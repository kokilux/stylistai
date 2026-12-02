import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import WardrobePage from "@/app/wardrobe/page"

const userId = "11111111-1111-4111-8111-111111111111"
const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn() }, getUser: vi.fn(), order: vi.fn(), upload: vi.fn(),
  remove: vi.fn(), invoke: vi.fn(), insert: vi.fn(), createSignedUrls: vi.fn(),
}))
const client = {
  auth: { getUser: mocks.getUser },
  from: () => ({ select: () => ({ order: mocks.order }), insert: mocks.insert }),
  storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove, createSignedUrls: mocks.createSignedUrls }) },
  functions: { invoke: mocks.invoke },
}
vi.mock("next/navigation", () => ({ useRouter: () => mocks.router }))
vi.mock("@/lib/supabase/client", () => ({ createClient: () => client }))

beforeEach(() => {
  mocks.getUser.mockResolvedValue({ data: { user: { id: userId } }, error: null })
  mocks.order.mockResolvedValue({ data: [{ id: "1", name: "青いシャツ", image_url: `${userId}/a.jpg`, colors: [] }], error: null })
  mocks.createSignedUrls.mockResolvedValue({ data: [{ path: `${userId}/a.jpg`, signedUrl: "https://signed.example/a.jpg" }], error: null })
  mocks.remove.mockResolvedValue({ error: null })
  mocks.upload.mockResolvedValue({ error: null })
  mocks.insert.mockResolvedValue({ error: null })
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = vi.fn(() => "blob:preview")
    static revokeObjectURL = vi.fn()
  })
})

afterEach(() => vi.unstubAllGlobals())

describe("wardrobe load and upload", () => {
  it("loads items immediately on mount instead of waiting forever", async () => {
    render(<WardrobePage />)
    expect(await screen.findByText("青いシャツ")).toBeInTheDocument()
    expect(mocks.getUser).toHaveBeenCalledTimes(1)
    expect(mocks.order).toHaveBeenCalled()
    expect(mocks.createSignedUrls).toHaveBeenCalledWith([`${userId}/a.jpg`], 3600)
  })

  it("shows a useful error rather than a generic fetch failure on missing table grants", async () => {
    mocks.order.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied for table wardrobe_items" }, status: 403 })
    render(<WardrobePage />)
    expect(await screen.findByRole("alert")).toHaveTextContent("データへのアクセス権がありません")
    expect(screen.getByRole("alert")).not.toHaveTextContent("permission denied for table")
  })

  it("recovers when the browser cannot reach REST by reading through the same-origin server", async () => {
    mocks.order.mockResolvedValue({ data: null, error: { code: "", message: "TypeError: Failed to fetch" }, status: 0 })
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      wardrobeItems: [{ id: "1", name: "サーバーから取得", image_url: null }], urls: {},
    }), { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)
    render(<WardrobePage />)
    expect(await screen.findByText("サーバーから取得")).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith("/api/wardrobe", { cache: "no-store" })
    expect(mocks.createSignedUrls).not.toHaveBeenCalled()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("shows the safe server error instead of a generic error when the fallback also fails", async () => {
    mocks.order.mockResolvedValue({ data: null, error: { code: "", message: "TypeError: Failed to fetch" }, status: 0 })
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: "ワードローブの取得に失敗しました（エラーコード: PGRST200）",
    }), { status: 502 })))
    render(<WardrobePage />)
    expect(await screen.findByRole("alert")).toHaveTextContent("PGRST200")
  })

  it("displays a safe HTTP status for an unknown REST error", async () => {
    mocks.order.mockResolvedValue({ data: null, error: { message: "private gateway response" }, status: 502 })
    render(<WardrobePage />)
    expect(await screen.findByRole("alert")).toHaveTextContent("ワードローブの取得に失敗しました（HTTP 502）")
    expect(screen.getByRole("alert")).not.toHaveTextContent("private gateway response")
  })

  it("still shows garment names if signing the photos fails", async () => {
    mocks.createSignedUrls.mockResolvedValue({ data: null, error: new Error("Storage unavailable") })
    render(<WardrobePage />)
    expect(await screen.findByText("青いシャツ")).toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("画像の表示用URLを取得できませんでした")
  })

  it("rejects unsupported files before uploading", async () => {
    render(<WardrobePage />)
    await screen.findByText("青いシャツ")
    fireEvent.change(screen.getByLabelText("服の画像を選択"), {
      target: { files: [new File(["bad"], "bad.gif", { type: "image/gif" })] },
    })
    expect(screen.getByRole("alert")).toHaveTextContent("JPEG・PNG・WebP")
    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it("removes an uploaded image if AI analysis fails, leaving no orphan", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("AI is unavailable") })
    render(<WardrobePage />)
    await screen.findByText("青いシャツ")
    fireEvent.change(screen.getByLabelText("服の画像を選択"), {
      target: { files: [new File(["image"], "shirt.jpg", { type: "image/jpeg" })] },
    })
    fireEvent.click(screen.getByRole("button", { name: "AI解析して保存" }))
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledTimes(1))
    const path = mocks.upload.mock.calls[0][0] as string
    expect(path).toMatch(new RegExp(`^${userId}/[0-9a-f-]{36}\\.jpg$`))
    expect(mocks.remove).toHaveBeenCalledWith([path])
    expect(mocks.insert).not.toHaveBeenCalled()
  })
})
