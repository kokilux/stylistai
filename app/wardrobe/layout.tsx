import Nav from "@/components/nav"

// Render protected pages per request; authentication runs in middleware.
export const dynamic = "force-dynamic"

export const metadata = {
  title: "デジタルワードローブ | stylistai",
  description: "服を登録してAIがカテゴリ・カラーを自動判定するデジタルワードローブ",
}

export default function WardrobeLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen"><Nav />{children}</div>
}
