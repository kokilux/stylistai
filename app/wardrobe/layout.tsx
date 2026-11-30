export const metadata = {
  title: "デジタルワードローブ | stylistai",
  description: "服を登録してAIがカテゴリ・カラーを自動判定するデジタルワードローブ",
}

export default function WardrobeLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen">{children}</div>
}
