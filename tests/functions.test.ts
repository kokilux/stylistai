import { beforeEach, expect, it, vi } from "vitest"
import { FunctionsHttpError } from "@supabase/supabase-js"
import { invokeFunction } from "@/lib/supabase/functions"

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }))
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ functions: { invoke: mocks.invoke } }) }))

beforeEach(() => mocks.invoke.mockResolvedValue({ data: { outfit: { outfit_name: "春" } }, error: null }))

it("returns successful function payloads", async () => {
  expect(await invokeFunction<{ outfit: { outfit_name: string } }>("outfit-generate", { prompt: "春" }))
    .toEqual({ outfit: { outfit_name: "春" } })
})

it("shows a useful error when the function returns 429 JSON", async () => {
  mocks.invoke.mockResolvedValue({ data: null, error: new FunctionsHttpError(
    new Response(JSON.stringify({ error: "AIの利用回数上限" }), { status: 429 })
  ) })
  await expect(invokeFunction("outfit-generate", { prompt: "春" })).rejects.toThrow("AIの利用回数上限")
})
