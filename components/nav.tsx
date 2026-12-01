"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Shirt, Sparkles, LayoutGrid, LogOut } from "lucide-react"

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const active = usePathname() === href
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
      }`}
    >
      {children}
    </Link>
  )
}

export default function Nav() {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSignOut = async () => {
    setSigningOut(true)
    setError(null)
    const { error } = await createClient().auth.signOut()
    if (error) {
      setError("ログアウトに失敗しました。もう一度お試しください。")
      setSigningOut(false)
      return
    }
    router.replace("/auth")
    router.refresh()
  }

  return (
    <nav aria-label="メインナビゲーション" className="fixed top-0 left-0 right-0 z-50 bg-background/90 backdrop-blur border-b">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg sm:text-xl">
          <Sparkles size={22} className="text-primary" />
          stylistai
        </Link>
        <div className="flex items-center gap-1 sm:gap-3">
          <NavLink href="/wardrobe"><LayoutGrid size={18} /><span className="sr-only sm:not-sr-only">ワードローブ</span></NavLink>
          <NavLink href="/outfits"><Shirt size={18} /><span className="sr-only sm:not-sr-only">AIコーデ</span></NavLink>
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="ログアウト"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium hover:bg-accent disabled:opacity-50"
          >
            <LogOut size={18} /><span className="hidden sm:inline">ログアウト</span>
          </button>
        </div>
      </div>
      {error && <p role="alert" className="bg-destructive/10 text-destructive text-center text-sm">{error}</p>}
    </nav>
  )
}
