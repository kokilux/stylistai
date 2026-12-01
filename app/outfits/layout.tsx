import Nav from "@/components/nav"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "AIコーデ作成 | stylistai",
  description: "ワードローブからAIが最適なコーディネートを提案",
}

export default function OutfitsLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen"><Nav />{children}</div>
}
