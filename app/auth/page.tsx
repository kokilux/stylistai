"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import {
  Sparkles,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle,
  Loader2,
  Smartphone,
} from "lucide-react"

export default function AuthPage() {
  const supabase = createClient()
  const router = useRouter()
  const [mode, setMode] = useState<"signin" | "signup">("signin")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const clearMessages = useCallback(() => {
    setError(null)
    setSuccess(null)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearMessages()
    setLoading(true)

    try {
      if (mode === "signin") {
        const { error: supabaseError } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (supabaseError) throw supabaseError
        setSuccess("ログインしました。リダイレクト中…")
        setTimeout(() => router.push("/wardrobe"), 1000)
      } else {
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })
        if (signUpError) throw signUpError

        // サインアップ成功後、自動的にログインを試行（mailer_autoconfirm が有効のため）
        try {
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email,
            password,
          })
          if (signInError) throw signInError
          setSuccess("アカウントを作成し、ログインしました。")
          setTimeout(() => router.push("/wardrobe"), 1000)
        } catch (signInErr: any) {
          // 自動ログインに失敗してもサインアップ自体は成功
          setSuccess(
            "アカウントを作成しました。メールを確認してログインしてください。"
          )
          setMode("signin")
        }
      }
    } catch (err: any) {
      let message = "認証に失敗しました"
      if (err.message?.includes("Invalid login credentials")) {
        message = "メールアドレスまたはパスワードが間違っています"
      } else if (err.message?.includes("Email not confirmed")) {
        message = "メールアドレスの確認が完了していません。メールをご確認ください。"
      } else if (err.message?.includes("User already registered")) {
        message = "このメールアドレスは既に登録されています"
      } else if (err.message?.includes("Password should be at least")) {
        message = "パスワードは6文字以上で設定してください"
      } else if (err.message) {
        message = err.message
      }
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleOAuthSignIn = async (provider: "google" | "apple") => {
    clearMessages()
    setLoading(true)
    try {
      const { error: supabaseError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (supabaseError) throw supabaseError
    } catch (err: any) {
      setError(err.message || `${provider} ログインに失敗しました`)
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6">
        {/* ヘッダー */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary text-primary-foreground mb-4">
            <Sparkles size={24} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">stylistai</h1>
          <p className="text-muted-foreground text-sm">
            AI パーソナルスタイリスト × デジタルワードローブ
          </p>
        </div>

        {/* エラー表示 */}
        {error && (
          <div
            className="flex items-center gap-3 p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm"
            role="alert"
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* 成功表示 */}
        {success && (
          <div
            className="flex items-center gap-3 p-4 rounded-lg bg-green-50 border border-green-100 text-green-800 text-sm"
            role="status"
          >
            <CheckCircle size={18} />
            <span>{success}</span>
          </div>
        )}

        {/* フォーム */}
        <div className="card p-6 space-y-5">
          <h2 className="text-lg font-semibold text-center">
            {mode === "signin" ? "ログイン" : "新規アカウント作成"}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* メール */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 pl-8 text-muted-foreground">
                <Mail size={16} />
                <label className="text-sm">メールアドレス</label>
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  clearMessages()
                }}
                className="input"
                placeholder="you@example.com"
                required
                autoComplete="email"
              />
            </div>

            {/* パスワード */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 pl-8 text-muted-foreground">
                <Lock size={16} />
                <label className="text-sm">パスワード</label>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    clearMessages()
                  }}
                  className="input pr-10"
                  placeholder="••••••••"
                  required
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="パスワードの表示/非表示"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              {mode === "signin" ? "ログイン" : "アカウント作成"}
            </button>

            <p className="text-center text-sm text-muted-foreground">
              {mode === "signin"
                ? "アカウントをお持ちでないですか？"
                : "すでにアカウントをお持ちですか？"}
              <button
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin")
                  clearMessages()
                }}
                className="text-primary font-medium hover:underline"
              >
                {mode === "signin" ? "新規作成はこちら" : "ログインはこちら"}
              </button>
            </p>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t"></span>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">
                  または続ける
                </span>
              </div>
            </div>

            {/* ソーシャルログイン */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleOAuthSignIn("google")}
                disabled={loading}
                className="btn-outline w-full flex items-center justify-center gap-2 text-sm disabled:opacity-50"
              >
                <Smartphone size={18} className="text-muted-foreground" />
                Google
              </button>
              <button
                onClick={() => handleOAuthSignIn("apple")}
                disabled={loading}
                className="btn-outline w-full flex items-center justify-center gap-2 text-sm disabled:opacity-50"
              >
                <Smartphone size={18} className="text-muted-foreground" />
                Apple
              </button>
            </div>

            <div className="text-center text-xs text-muted-foreground mt-4">
              パスワードをお忘れの場合は、<br />
              ログイン画面からリセットリンクをリクエストしてください。
            </div>
          </form>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          stylistai は個人利用のためのワードローブアプリです。
        </p>
      </div>
    </div>
  )
}
