"use client"

import { useState, useCallback, useEffect } from "react"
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
  const [mounted, setMounted] = useState(false)

  // ブラウザ環境でのみセッションチェック
  useEffect(() => {
    setMounted(true)
    // ページ読み込み時に既存セッションがあればワードローブへ
    const checkExistingSession = async () => {
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        router.push("/wardrobe")
      }
    }
    checkExistingSession()
  }, [])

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
        const { error: signInError, data } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (signInError) throw signInError
        if (!data.session) throw new Error("セッションが作成できませんでした")
        setSuccess("ログインしました。ワードローブへ遷移します…")
        setTimeout(() => router.push("/wardrobe"), 800)
      } else {
        // 1. サインアップ
        const { error: signUpError, data: signUpData } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })
        if (signUpError) throw signUpError

        // 2. サインアップ成功後、即座にログインを試行（mailer_autoconfirm=true 前提）
        const { error: signInError, data: signInData } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          })
        if (signInError) throw signInError
        if (!signInData.session) throw new Error("セッションが作成できませんでした")

        setSuccess("アカウントを作成し、ログインしました。")
        setTimeout(() => router.push("/wardrobe"), 800)
      }
    } catch (err: any) {
      // Supabase エラーメッセージを日本語に変換
      let message = "認証に失敗しました"
      const errMsg = err.message || ""
      if (errMsg.includes("Invalid login credentials")) {
        message = "メールアドレスまたはパスワードが間違っています"
      } else if (errMsg.includes("Email not confirmed")) {
        message = "メールアドレスの確認が完了していません。メールをご確認ください。"
      } else if (errMsg.includes("User already registered")) {
        message = "このメールアドレスは既に登録されています"
      } else if (errMsg.includes("Password should be at least")) {
        message = "パスワードは6文字以上で設定してください"
      } else if (errMsg.includes("signup is currently disabled")) {
        message = "新規登録は現在無効です"
      } else if (errMsg) {
        message = errMsg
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
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-pink-400 via-orange-400 to-yellow-400 text-white mb-4 shadow-lg">
            <Sparkles size={32} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">stylistai</h1>
          <p className="text-muted-foreground text-sm">
            AI パーソナルスタイリスト × デジタルワードローブ
          </p>
        </div>

        {/* エラー表示 */}
        {error && (
          <div
            className="flex items-start gap-3 p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm"
            role="alert"
          >
            <AlertCircle size={18} className="mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* 成功表示 */}
        {success && (
          <div
            className="flex items-start gap-3 p-4 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm"
            role="status"
          >
            <CheckCircle size={18} className="mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        {/* フォーム */}
        <div className="card p-8 space-y-6">
          <h2 className="text-xl font-semibold text-center">
            {mode === "signin" ? "ようこそ戻ってきました" : "新規アカウント作成"}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* メール */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 pl-8 text-muted-foreground">
                <Mail size={16} />
                <label className="text-sm font-medium">メールアドレス</label>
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
                <label className="text-sm font-medium">パスワード</label>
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
              className="btn-primary w-full disabled:opacity-50 disabled:pointer-events-none py-3"
            >
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              {mode === "signin" ? "ログイン" : "アカウントを作成"}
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
                className="btn-outline w-full flex items-center justify-center gap-2 text-sm disabled:opacity-50 py-2"
              >
                <Smartphone size={18} className="text-muted-foreground" />
                Google
              </button>
              <button
                onClick={() => handleOAuthSignIn("apple")}
                disabled={loading}
                className="btn-outline w-full flex items-center justify-center gap-2 text-sm disabled:opacity-50 py-2"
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
