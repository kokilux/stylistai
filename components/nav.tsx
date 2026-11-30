"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Shirt, Sparkles, LayoutGrid } from "lucide-react"

const NavLink = ({ href, children }: { href: string; children: React.ReactNode }) => {
  const pathname = usePathname()
  const active = pathname === href
  return (
    <Link
      href={href}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      }`}
    >
      {children}
    </Link>
  )
}

export default function Nav() {
  const pathname = usePathname()

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur border-b">
      <div className="max-w-5xl mx-auto p-4">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl">
            <Sparkles size={24} className="text-primary" />
            stylistai
          </Link>
          <div className="flex items-center gap-3">
            <NavLink href="/wardrobe">
              <LayoutGrid size={20} />
              ワードローブ
            </NavLink>
            <NavLink href="/outfits">
              <Shirt size={20} />
              AIコーデ
            </NavLink>
          </div>
        </div>
      </div>
    </nav>
  )
}
