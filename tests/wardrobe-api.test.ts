import { beforeEach, expect, it, vi } from "vitest"
import { GET } from "@/app/api/wardrobe/route"

const userId = "11111111-1111-4111-8111-111111111111"
const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), from: vi.fn(), select: vi.fn(), eq: vi.fn(), order: vi.fn(),
  signedImageUrls: vi.fn(),
}))
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser }, from: mocks.from }),
}))
vi.mock("@/lib/wardrobe-images", () => ({ signedImageUrls: mocks.signedImageUrls }))

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co"
  mocks.getUser.mockResolvedValue({ data: { user: { id: userId } }, error: null })
  mocks.from.mockReturnValue({ select: mocks.select })
  mocks.select.mockReturnValue({ eq: mocks.eq })
  mocks.eq.mockReturnValue({ order: mocks.order })
  mocks.order.mockResolvedValue({ data: [{ id: "1", name: "青い服", image_url: `${userId}/a.jpg` }], error: null })
  mocks.signedImageUrls.mockResolvedValue({ [`${userId}/a.jpg`]: "https://signed.example/a.jpg" })
})

it("rejects anonymous reads before querying, without leaking rows", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null })
  const response = await GET()
  expect(response.status).toBe(401)
  expect(response.headers.get("cache-control")).toContain("no-store")
  expect(mocks.from).not.toHaveBeenCalled()
})

it("queries only the authenticated owner's rows and never caches signed URLs", async () => {
  const response = await GET()
  expect(response.status).toBe(200)
  expect(response.headers.get("cache-control")).toBe("private, no-store")
  expect(mocks.from).toHaveBeenCalledWith("wardrobe_items")
  expect(mocks.select).toHaveBeenCalledWith("id, name, brand, category, sub_category, colors, image_url, ai_tags")
  expect(mocks.eq).toHaveBeenCalledWith("user_id", userId)
  expect(mocks.signedImageUrls).toHaveBeenCalledWith(expect.anything(), [`${userId}/a.jpg`],
    userId, "https://example.supabase.co")
  expect(await response.json()).toMatchObject({
    wardrobeItems: [{ name: "青い服" }],
    urls: { [`${userId}/a.jpg`]: "https://signed.example/a.jpg" },
  })
})

it("reports database permission failures without returning SQL messages", async () => {
  mocks.order.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied for table wardrobe_items" } })
  const response = await GET()
  expect(response.status).toBe(403)
  expect(JSON.stringify(await response.json())).not.toContain("permission denied")
  expect(mocks.signedImageUrls).not.toHaveBeenCalled()
})

it("distinguishes server-side database connectivity from client connectivity", async () => {
  mocks.order.mockResolvedValue({ data: null,
    error: { code: "", message: "TypeError: Failed to fetch", details: "private stack" }, status: 0 })
  const response = await GET()
  expect(response.status).toBe(502)
  expect(await response.json()).toEqual({ error: "サーバーからデータベースに接続できませんでした" })
})

it("continues to show the items when image signing is unavailable", async () => {
  mocks.signedImageUrls.mockRejectedValue(new Error("Storage temporarily unavailable"))
  const response = await GET()
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({
    wardrobeItems: [{ id: "1", name: "青い服", image_url: `${userId}/a.jpg` }],
    urls: {}, warning: "画像の表示用URLを取得できませんでした",
  })
})
