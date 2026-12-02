import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import WardrobePage from "@/app/wardrobe/page"

const userId = "11111111-1111-4111-8111-111111111111"
const analysis = {
  category: "tops", sub_category: "薄手のシャツ", colors: [{ name: "青", hex: "#125aa3" }],
  season: ["spring"], occasion_tags: ["casual"], ai_confidence: 85,
}
const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn() }, getUser: vi.fn(), order: vi.fn(), upload: vi.fn(),
  remove: vi.fn(), invoke: vi.fn(), insert: vi.fn(), deleteEq: vi.fn(), createSignedUrls: vi.fn(),
}))
const client = {
  auth: { getUser: mocks.getUser },
  from: () => ({ select: () => ({ order: mocks.order }), insert: mocks.insert,
    delete: () => ({ eq: mocks.deleteEq }) }),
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
  mocks.deleteEq.mockResolvedValue({ error: null })
  mocks.invoke.mockReset()
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = vi.fn(() => "blob:preview")
    static revokeObjectURL = vi.fn()
  })
})

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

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

  it("shows the integrated lab without requiring a browser API key", async () => {
    render(<WardrobePage />)
    expect(await screen.findByText("青いシャツ")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "画像を選ぶ" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "解析結果" })).toBeInTheDocument()
    expect(screen.getByText("まだ解析結果はありません")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "AI解析して保存" })).toBeDisabled()
    expect(screen.queryByLabelText(/APIキー/)).not.toBeInTheDocument()
  })

  it("accepts a dropped photo and cancels without uploading it", async () => {
    render(<WardrobePage />)
    await screen.findByText("青いシャツ")
    const file = new File(["image"], "shirt.jpg", { type: "image/jpeg" })
    fireEvent.drop(screen.getByText("画像をここにドロップ").closest("label")!, {
      dataTransfer: { files: [file] },
    })
    expect(screen.getByAltText("選択した服のプレビュー")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "AI解析して保存" })).toBeEnabled()
    fireEvent.click(screen.getByRole("button", { name: "キャンセル" }))
    expect(screen.queryByAltText("選択した服のプレビュー")).not.toBeInTheDocument()
    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it("keeps typed details when a photo is selected or replaced", async () => {
    render(<WardrobePage />)
    await screen.findByText("青いシャツ")
    const name = screen.getByLabelText("アイテム名（任意）")
    fireEvent.change(name, { target: { value: "お気に入り" } })
    fireEvent.change(screen.getByLabelText("服の画像を選択"), {
      target: { files: [new File(["first"], "first.jpg", { type: "image/jpeg" })] },
    })
    expect(name).toHaveValue("お気に入り")
    fireEvent.change(screen.getByLabelText("服の画像を選択"), {
      target: { files: [new File(["second"], "second.jpg", { type: "image/jpeg" })] },
    })
    expect(name).toHaveValue("お気に入り")
    expect(screen.getByText(/second\.jpg/)).toBeInTheDocument()
  })

  it("keeps results hidden until the DB insert succeeds and displays the saved analysis", async () => {
    let finishInsert: ((value: { error: null }) => void) | undefined
    mocks.insert.mockImplementation(() => new Promise((resolve) => { finishInsert = resolve }))
    mocks.invoke.mockResolvedValue({ data: { analysis }, error: null })
    const browserFetch = vi.fn()
    vi.stubGlobal("fetch", browserFetch)
    render(<WardrobePage />)
    await screen.findByText("青いシャツ")
    fireEvent.change(screen.getByLabelText("服の画像を選択"), {
      target: { files: [new File(["image"], "shirt.jpg", { type: "image/jpeg" })] },
    })
    fireEvent.change(screen.getByLabelText("アイテム名（任意）"), { target: { value: "マイシャツ" } })
    fireEvent.change(screen.getByLabelText("ブランド（任意）"), { target: { value: "例のブランド" } })
    fireEvent.click(screen.getByRole("button", { name: "AI解析して保存" }))
    await waitFor(() => expect(mocks.insert).toHaveBeenCalledTimes(1))
    expect(screen.getByText("ワードローブに保存中…")).toBeInTheDocument()
    expect(screen.queryByText("✓ ワードローブに保存済み")).not.toBeInTheDocument()
    expect(mocks.invoke).toHaveBeenCalledWith("wardrobe-analyze", { body: { imagePath: mocks.upload.mock.calls[0][0] } })
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
      user_id: userId, name: "マイシャツ", brand: "例のブランド", category: "tops",
      colors: analysis.colors, season: ["spring"], image_url: mocks.upload.mock.calls[0][0],
      ai_tags: analysis,
    }))
    finishInsert?.({ error: null })
    expect(await screen.findByText("✓ ワードローブに保存済み")).toBeInTheDocument()
    expect(screen.getByText("薄手のシャツ")).toBeInTheDocument()
    expect(screen.getByText("トップス")).toBeInTheDocument()
    expect(screen.getByText("保存名：マイシャツ")).toBeInTheDocument()
    expect(screen.getByText("85%")).toBeInTheDocument()
    expect(screen.getByText("青")).toBeInTheDocument()
    expect(screen.getByText("#125AA3")).toBeInTheDocument()
    expect(screen.getByText("春")).toBeInTheDocument()
    expect(screen.getByText("カジュアル")).toBeInTheDocument()
    expect(screen.getByText("生のJSONを見る")).toBeInTheDocument()
    expect(screen.getByText(/"ai_confidence": 85/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "AI解析して保存" })).toBeDisabled()
    expect(browserFetch).not.toHaveBeenCalled()
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it("does not show a saved result and cleans up the image when insertion fails", async () => {
    mocks.invoke.mockResolvedValue({ data: { analysis }, error: null })
    mocks.insert.mockResolvedValue({ error: new Error("保存に失敗しました") })
    render(<WardrobePage />)
    await screen.findByText("青いシャツ")
    fireEvent.change(screen.getByLabelText("服の画像を選択"), {
      target: { files: [new File(["image"], "shirt.jpg", { type: "image/jpeg" })] },
    })
    fireEvent.click(screen.getByRole("button", { name: "AI解析して保存" }))
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith([mocks.upload.mock.calls[0][0]]))
    expect(await screen.findByRole("alert")).toHaveTextContent("保存に失敗しました")
    expect(screen.queryByText("✓ ワードローブに保存済み")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "AI解析して保存" })).toBeEnabled()
  })

  it("keeps the saved result when refreshing the list later fails", async () => {
    mocks.invoke.mockResolvedValue({ data: { analysis }, error: null })
    mocks.order.mockResolvedValueOnce({ data: [{ id: "1", name: "青いシャツ", image_url: null, colors: [] }], error: null })
      .mockResolvedValue({ data: null, error: { code: "", message: "Failed to fetch" }, status: 0 })
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network error")))
    render(<WardrobePage />)
    await screen.findByText("青いシャツ")
    fireEvent.change(screen.getByLabelText("服の画像を選択"), {
      target: { files: [new File(["image"], "shirt.jpg", { type: "image/jpeg" })] },
    })
    fireEvent.click(screen.getByRole("button", { name: "AI解析して保存" }))
    expect(await screen.findByText("✓ ワードローブに保存済み")).toBeInTheDocument()
    expect(await screen.findByRole("alert")).toHaveTextContent("保存は完了しましたが、一覧を更新できませんでした")
    expect(screen.getByRole("alert")).toHaveTextContent("データ取得サーバーに接続できません")
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it("reopens saved AI results from the collection and clears them after deletion", async () => {
    mocks.order.mockImplementation(async () => ({
      data: mocks.deleteEq.mock.calls.length ? [] : [{ id: "1", name: "青いシャツ",
        image_url: `${userId}/a.jpg`, colors: analysis.colors, ai_tags: analysis }],
      error: null,
    }))
    vi.spyOn(window, "confirm").mockReturnValue(true)
    render(<WardrobePage />)
    expect(await screen.findByText("青いシャツ")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "青いシャツの解析結果を表示" }))
    expect(screen.getByText("✓ ワードローブに保存済み")).toBeInTheDocument()
    expect(screen.getByText("薄手のシャツ")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "青いシャツを削除" }))
    await waitFor(() => expect(mocks.deleteEq).toHaveBeenCalledWith("id", "1"))
    await waitFor(() => expect(screen.queryByText("✓ ワードローブに保存済み")).not.toBeInTheDocument())
    expect(mocks.remove).toHaveBeenCalledWith([`${userId}/a.jpg`])
  })

  it("confirms before discarding a draft to view a saved result, then scrolls to it", async () => {
    mocks.order.mockResolvedValue({ data: [{ id: "1", name: "青いシャツ", image_url: null,
      colors: analysis.colors, ai_tags: analysis }], error: null })
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true)
    render(<WardrobePage />)
    expect(await screen.findByText("青いシャツ")).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("服の画像を選択"), {
      target: { files: [new File(["image"], "new.jpg", { type: "image/jpeg" })] },
    })
    const scroll = vi.fn()
    Object.defineProperty(document.getElementById("analysis-result")!, "scrollIntoView", { value: scroll })
    const open = screen.getByRole("button", { name: "青いシャツの解析結果を表示" })
    fireEvent.click(open)
    expect(confirm).toHaveBeenCalledOnce()
    expect(screen.getByAltText("選択した服のプレビュー")).toBeInTheDocument()
    expect(screen.queryByText("✓ ワードローブに保存済み")).not.toBeInTheDocument()
    fireEvent.click(open)
    expect(screen.queryByAltText("選択した服のプレビュー")).not.toBeInTheDocument()
    expect(screen.getByText("✓ ワードローブに保存済み")).toBeInTheDocument()
    expect(scroll).toHaveBeenCalledWith({ block: "start" })
  })

  it("does not present partial older AI data as a completed analysis", async () => {
    mocks.order.mockResolvedValue({ data: [{ id: "1", name: "青いシャツ", image_url: null, colors: [],
      ai_tags: { category: "tops" } }], error: null })
    render(<WardrobePage />)
    expect(await screen.findByText("青いシャツ")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "青いシャツの解析結果を表示" })).not.toBeInTheDocument()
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
