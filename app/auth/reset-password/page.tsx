"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"

export default function ResetPasswordPage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    createClient().auth.getUser().then(({ data }) => {
      if (!active) return
      if (!data.user) router.replace("/auth")
      else setReady(true)
    }).catch(() => { if (active) router.replace("/auth") })
    return () => { active = false }
  }, [router])

  const updatePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const { error } = await createClient().auth.updateUser({ password })
      if (error) throw error
      router.replace("/wardrobe")
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "パスワードの変更に失敗しました")
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="card p-8 w-full max-w-md space-y-6">
        <h1 className="text-2xl font-bold">新しいパスワードを設定</h1>
        {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
        {ready ? (
          <form onSubmit={updatePassword} className="space-y-4">
            <label htmlFor="new-password" className="block text-sm font-medium">新しいパスワード</label>
            <input id="new-password" type="password" minLength={6} required
              autoComplete="new-password" value={password}
              onChange={(event) => setPassword(event.target.value)} className="input" />
            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? "変更中…" : "パスワードを変更"}
            </button>
          </form>
        ) : <p role="status">認証中…</p>}
        <Link href="/auth" className="block text-sm text-primary hover:underline">ログイン画面に戻る</Link>
      </div>
    </main>
  )
}
