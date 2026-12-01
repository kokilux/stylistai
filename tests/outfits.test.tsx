import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import OutfitsPage from "@/app/outfits/page"

const id = "33333333-3333-4333-8333-333333333333"
const user = "11111111-1111-4111-8111-111111111111"
const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn() }, getUser: vi.fn(), wardrobeOrder: vi.fn(), outfitsOrder: vi.fn(),
  invoke: vi.fn(), rpc: vi.fn(),
}))
const client = {
  auth: { getUser: mocks.getUser },
  from: (table: string) => ({ select: () => ({ order: table === "outfits" ? mocks.outfitsOrder : mocks.wardrobeOrder }) }),
  functions: { invoke: mocks.invoke },
  rpc: mocks.rpc,
}
vi.mock("next/navigation", () => ({ useRouter: () => mocks.router }))
vi.mock("@/lib/supabase/client", () => ({ createClient: () => client }))

beforeEach(() => {
  mocks.getUser.mockResolvedValue({ data: { user: { id: user } }, error: null })
  mocks.wardrobeOrder.mockResolvedValue({ data: [{ id, name: "青いシャツ", category: "tops", image_url: null }], error: null })
  mocks.outfitsOrder.mockResolvedValue({ data: [], error: null })
  mocks.rpc.mockResolvedValue({ error: null })
  mocks.invoke.mockResolvedValue({ data: { outfit: {
    outfit_name: "お出かけコーデ", occasion: "休日", styling_tip: "楽しんで",
    selected_items: [{ wardrobe_item_id: id, slot: "top", reason: "色が合う" }],
  } }, error: null })
})

describe("outfit generation and persistence", () => {
  it("sends only the prompt and atomically saves the validated selection", async () => {
    render(<OutfitsPage />)
    await screen.findByText("ワードローブ: 1 アイテム登録済み")
    fireEvent.change(screen.getByLabelText("どんなコーデがいい？"), { target: { value: "春の外出" } })
    fireEvent.click(screen.getByRole("button", { name: "コーデを生成" }))
    expect(await screen.findByText("お出かけコーデ")).toBeInTheDocument()
    expect(mocks.invoke).toHaveBeenCalledWith("outfit-generate", { body: { prompt: "春の外出" } })
    fireEvent.click(screen.getByRole("button", { name: "このコーデを保存" }))
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("create_outfit_with_items", {
      p_name: "お出かけコーデ", p_occasion: "休日", p_ai_prompt: "春の外出",
      p_items: [{ wardrobe_item_id: id, slot: "top" }],
    }))
  })

  it("reports an authenticated read permission failure without exposing SQL details", async () => {
    mocks.outfitsOrder.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied for table outfits" } })
    render(<OutfitsPage />)
    expect(await screen.findByRole("alert")).toHaveTextContent("データへのアクセス権がありません")
    expect(screen.getByRole("alert")).not.toHaveTextContent("permission denied for table")
  })

  it("refuses a model response that references a nonexistent item", async () => {
    mocks.invoke.mockResolvedValue({ data: { outfit: {
      outfit_name: "偽物", selected_items: [{ wardrobe_item_id: "not-owned", slot: "top" }],
    } }, error: null })
    render(<OutfitsPage />)
    await screen.findByText("ワードローブ: 1 アイテム登録済み")
    fireEvent.change(screen.getByLabelText("どんなコーデがいい？"), { target: { value: "春" } })
    fireEvent.click(screen.getByRole("button", { name: "コーデを生成" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid or duplicate wardrobe item")
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
})
