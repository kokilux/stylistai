"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Sparkles, Mail, Lock } from "lucide-react"

export default function AuthPage() {
  const supabase = createClient()
  const router = useRouter()
  const [mode, setMode] = useState<"signin" | "signup">("signin")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [_error, setError] = useState<string | null>(null)
  const [_isLoading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (error) throw error
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        })
        if (error) throw error
      }
      router.push("/wardrobe")
    } catch (err: any) {
      setError(err.message || "認証に失敗しました")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-md p-6 space-y-6">
        <div className="text-center">
          <Sparkles size={40} className="mx-auto text-primary mb-4" />
          <h1 className="text-2xl font-bold">stylistai</h1>
          <p className="text-muted-foreground">
            AI パーソナルスタイリスト × デジタルワードローブ
          </p>
        </div>

        <div className="card p-6 space-y-4">
          <h2 className="text-lg font-semibold text-center">
            {mode === "signin" ? "ログイン" : "新規登録"}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 pl-8 text-muted-foreground">
                <Mail size={16} />
                <label className="text-sm">メールアドレス</label>
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 pl-8 text-muted-foreground">
                <Lock size={16} />
                <label className="text-sm">パスワード</label>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
                required
              />
            </div>
            <button
              type="submit"
              disabled={_isLoading}
              className="btn-primary w-full disabled:opacity-50"
            >
              {_isLoading ? "処理中…" : mode === "signin" ? "ログイン" : "アカウント作成"}
            </button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            {mode === "signin"
              ? "アカウントをお持ちでないですか？"
              : "すでにアカウントをお持ちですか？"}
            <button
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="text-primary font-medium hover:underline"
            >
              {mode === "signin" ? "こちらから作成" : "こちらからログイン"}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
