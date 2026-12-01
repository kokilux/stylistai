import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import AuthForm from "@/app/auth/auth-form"
import ResetPasswordPage from "@/app/auth/reset-password/page"
import { GET } from "@/app/auth/callback/route"

const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn(), refresh: vi.fn() },
  auth: {
    getUser: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn(),
    signInWithOAuth: vi.fn(), exchangeCodeForSession: vi.fn(), verifyOtp: vi.fn(),
    resetPasswordForEmail: vi.fn(), updateUser: vi.fn(),
  },
}))

vi.mock("next/navigation", () => ({ useRouter: () => mocks.router }))
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: mocks.auth }) }))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: mocks.auth }) }))

beforeEach(() => {
  mocks.auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
  mocks.auth.signUp.mockResolvedValue({ data: { session: null }, error: null })
  mocks.auth.signInWithOAuth.mockResolvedValue({ error: null })
  mocks.auth.exchangeCodeForSession.mockResolvedValue({ error: null })
  mocks.auth.verifyOtp.mockResolvedValue({ error: null })
  mocks.auth.resetPasswordForEmail.mockResolvedValue({ error: null })
  mocks.auth.updateUser.mockResolvedValue({ error: null })
})

describe("email and OAuth authentication", () => {
  it("shows the signup form for ?mode=signup and handles required email confirmation", async () => {
    render(<AuthForm initialMode="signup" callbackError={false} />)
    fireEvent.change(screen.getByLabelText("メールアドレス"), { target: { value: "me@example.com" } })
    fireEvent.change(screen.getByLabelText("パスワード"), { target: { value: "correct horse" } })
    fireEvent.click(screen.getByRole("button", { name: "アカウントを作成" }))

    await waitFor(() => expect(mocks.auth.signUp).toHaveBeenCalledTimes(1))
    expect(mocks.auth.signInWithPassword).not.toHaveBeenCalled()
    expect(await screen.findByRole("status")).toHaveTextContent("確認メールを送信しました")
    expect(mocks.router.replace).not.toHaveBeenCalled()
  })

  it("does not accidentally submit the form when switching modes or clicking OAuth", async () => {
    render(<AuthForm initialMode="signin" callbackError={false} />)
    fireEvent.click(screen.getByRole("button", { name: "新規作成はこちら" }))
    expect(screen.getByRole("button", { name: "アカウントを作成" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /Google/ }))
    await waitFor(() => expect(mocks.auth.signInWithOAuth).toHaveBeenCalledTimes(1))
    expect(mocks.auth.signUp).not.toHaveBeenCalled()
    expect(mocks.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it("sends a recovery link without requiring the old password", async () => {
    render(<AuthForm initialMode="signin" callbackError={false} />)
    fireEvent.click(screen.getByRole("button", { name: "パスワードをお忘れですか？" }))
    expect(screen.queryByLabelText("パスワード")).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("メールアドレス"), { target: { value: "me@example.com" } })
    fireEvent.click(screen.getByRole("button", { name: "再設定メールを送信" }))
    await waitFor(() => expect(mocks.auth.resetPasswordForEmail).toHaveBeenCalledWith("me@example.com", {
      redirectTo: "http://localhost:3000/auth/callback?next=/auth/reset-password",
    }))
    expect(await screen.findByRole("status")).toHaveTextContent("再設定メールを送信しました")
  })

  it("signs in and navigates to the protected wardrobe", async () => {
    mocks.auth.signInWithPassword.mockResolvedValue({ data: { session: { user: { id: "id" } } }, error: null })
    render(<AuthForm initialMode="signin" callbackError={false} />)
    fireEvent.change(screen.getByLabelText("メールアドレス"), { target: { value: "me@example.com" } })
    fireEvent.change(screen.getByLabelText("パスワード"), { target: { value: "password" } })
    fireEvent.click(screen.getByRole("button", { name: "ログイン" }))
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/wardrobe"))
    expect(mocks.router.refresh).toHaveBeenCalled()
  })
})

it("updates a recovered user's password and navigates to the wardrobe", async () => {
  mocks.auth.getUser.mockResolvedValue({ data: { user: { id: "id" } }, error: null })
  render(<ResetPasswordPage />)
  fireEvent.change(await screen.findByLabelText("新しいパスワード"), { target: { value: "new-password" } })
  fireEvent.click(screen.getByRole("button", { name: "パスワードを変更" }))
  await waitFor(() => expect(mocks.auth.updateUser).toHaveBeenCalledWith({ password: "new-password" }))
  expect(mocks.router.replace).toHaveBeenCalledWith("/wardrobe")
})

describe("auth callback", () => {
  it("exchanges the code, ignoring arbitrary redirect URLs", async () => {
    const response = await GET(new Request("https://stylist.example/auth/callback?code=123&next=https://evil.example"))
    expect(mocks.auth.exchangeCodeForSession).toHaveBeenCalledWith("123")
    expect(response.headers.get("location")).toBe("https://stylist.example/wardrobe")
  })

  it("allows only the password-reset destination and accepts token-hash email links", async () => {
    const recovery = await GET(new Request("https://stylist.example/auth/callback?token_hash=hash&type=recovery&next=/auth/reset-password"))
    expect(mocks.auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "hash", type: "recovery" })
    expect(recovery.headers.get("location")).toBe("https://stylist.example/auth/reset-password")
    const unsafe = await GET(new Request("https://stylist.example/auth/callback?code=123&next=https://evil.example"))
    expect(unsafe.headers.get("location")).toBe("https://stylist.example/wardrobe")
  })

  it("returns to login for missing or invalid codes", async () => {
    const missing = await GET(new Request("https://stylist.example/auth/callback"))
    expect(missing.headers.get("location")).toBe("https://stylist.example/auth?error=callback")
    mocks.auth.exchangeCodeForSession.mockResolvedValue({ error: new Error("invalid") })
    const invalid = await GET(new Request("https://stylist.example/auth/callback?code=invalid"))
    expect(invalid.headers.get("location")).toBe("https://stylist.example/auth?error=callback")
  })
})
