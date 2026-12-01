import { beforeEach, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { middleware } from "@/middleware"

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), setAll: null as null | ((cookies: { name: string; value: string; options: object }[]) => void) }))
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, config: { cookies: { setAll: typeof mocks.setAll } }) => {
    mocks.setAll = config.cookies.setAll
    return { auth: { getUser: mocks.getUser } }
  },
}))

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co"
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "dummy"
})

it("blocks anonymous access to protected routes and preserves refreshed cookies", async () => {
  mocks.getUser.mockImplementation(async () => {
    mocks.setAll?.([{ name: "sb-token", value: "refreshed", options: { path: "/", httpOnly: true } }])
    return { data: { user: null } }
  })
  const response = await middleware(new NextRequest("https://stylist.example/wardrobe"))
  expect(response.status).toBe(307)
  expect(response.headers.get("location")).toBe("https://stylist.example/auth")
  expect(response.cookies.get("sb-token")?.value).toBe("refreshed")
})

it("allows a verified user through", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: { id: "id" } } })
  const response = await middleware(new NextRequest("https://stylist.example/outfits"))
  expect(response.status).toBe(200)
})
