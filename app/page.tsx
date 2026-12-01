"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Sparkles,
  Shirt,
  LayoutGrid,
  Camera,
  Users,
  ArrowRight,
  CheckCircle2,
  Image,
  Wand2,
} from "lucide-react"

const features = [
  {
    icon: Camera,
    title: "デジタルワードローブ",
    description:
      "服の写真をアップロードするだけ。AIがカテゴリ・カラー・シーズンを自動判定し、クローゼットをデジタル化。",
  },
  {
    icon: Wand2,
    title: "AI コーデ作成",
    description:
      "「デートに着ていく春コーデ」と伝えるだけ。ワードローブからAIが最適な組み合わせを提案。",
  },
  {
    icon: Image,
    title: "バーチャルトライオン",
    description:
      "自分の写真にコーデを合成。購入前のフィット不安を解消し、失敗しない買い物を。",
  },
  {
    icon: Users,
    title: "ソーシャルシェア",
    description:
      "作ったコーデを投稿して、いいねやコメントをもらおう。他のユーザーの着こなしからインスピレーションを。",
  },
]

const steps = [
  {
    number: "01",
    title: "服を登録",
    description: "持っている服の写真をアップロード。AIが自動でアイテムを分類・タグ付けします。",
  },
  {
    number: "02",
    title: "AIにコーデを頼む",
    description: "やりたい雰囲気を伝えるだけ。ワードローブから最適な組み合わせを提案します。",
  },
  {
    number: "03",
    title: "着て出かける",
    description: "提案されたコーデを着て、毎日をもっと楽しく。バーチャル試着もできます。",
  },
]

export default function HomePage() {
  const pathname = usePathname()

  return (
    <div className="min-h-screen bg-background">
      {/* ナビゲーション */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <Sparkles size={20} className="text-primary" />
              <span className="font-bold text-xl tracking-tight">stylistai</span>
            </div>
            <div className="hidden md:flex items-center gap-6">
              <Link
                href="/wardrobe"
                className={`text-sm font-medium transition-colors ${
                  pathname === "/wardrobe" ? "text-primary" : "text-muted-foreground hover:text-primary"
                }`}
              >
                ワードローブ
              </Link>
              <Link
                href="/outfits"
                className={`text-sm font-medium transition-colors ${
                  pathname === "/outfits" ? "text-primary" : "text-muted-foreground hover:text-primary"
                }`}
              >
                AIコーデ
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/auth" className="text-sm font-medium text-muted-foreground hover:text-primary">
                ログイン
              </Link>
              <Link
                href="/auth?mode=signup"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                新規登録
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* ヒーローセクション */}
      <section className="relative pt-20 pb-12 lg:pt-32 lg:pb-24 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,_hsl(var(--accent)/0.4),_transparent_50%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-6 uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              新機能：AI コーデ作成
            </span>
            <h1 className="text-5xl lg:text-7xl font-bold tracking-tight mb-6 leading-tight">
              持っている服を、<br />
              <span className="text-primary">もっとおしゃれに。</span>
            </h1>
            <p className="text-lg lg:text-xl text-muted-foreground mb-10 max-w-lg mx-auto leading-relaxed">
              ワードローブに眠る服をAIがコーデ。<br />
              毎朝の「何を着よう」を終わらせよう。
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/auth?mode=signup"
                className="w-full sm:w-auto rounded-lg bg-primary px-8 py-4 text-lg font-semibold text-primary-foreground shadow-lg hover:bg-primary/90 transition-all"
              >
                <ArrowRight size={20} className="mr-2" />
                無料で始める
              </Link>
              <Link
                href="/wardrobe"
                className="w-full sm:w-auto rounded-lg border border-input bg-background px-8 py-4 text-lg font-semibold hover:bg-accent transition-colors"
              >
                機能を見る
              </Link>
            </div>
          </div>

          {/* デコレーション：ワードローブのイメージ */}
          <div className="mt-16 flex justify-center">
            <div className="relative w-full max-w-md">
              <div className="absolute -inset-4 bg-primary/20 rounded-2xl blur-[80px]" />
              <div className="relative rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
                <div className="bg-muted p-4">
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div
                        key={i}
                        className={`aspect-square rounded-lg bg-gradient-to-br ${
                          i % 3 === 0 ? "from-blue-100 to-indigo-200"
                          : i % 3 === 1 ? "from-pink-100 to-red-200"
                          : "from-green-100 to-emerald-200"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex gap-2">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-24 rounded-xl bg-muted/50" />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 機能紹介 */}
      <section className="py-20 border-y border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight mb-4">ワードローブを、知的に。</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              あなたのクローゼットをデジタル化し、AIが毎日の着こなしを提案。
              服を買い足す前に、持っている服を最大限に活用しよう。
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, idx) => (
              <div
                key={idx}
                className="card p-6 hover:shadow-md transition-shadow group"
              >
                <div className="w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                  <feature.icon size={20} />
                </div>
                <h3 className="font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3ステップ */}
      <section className="py-20 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight mb-4">使い方は3ステップ</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              面倒な入力は不要。写真を撮って、AIに任せるだけ。
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-12">
            {steps.map((step, idx) => (
              <div key={idx} className="text-center">
                <div className="flex items-center justify-center gap-2 mb-6">
                  <span className="w-10 h-10 rounded-full bg-primary text-primary-foreground font-bold flex items-center justify-center">
                    {step.number}
                  </span>
                  <CheckCircle2 size={20} className="text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-3">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="card p-8 md:p-12 text-center rounded-2xl">
            <h2 className="text-3xl font-bold mb-6">今日からワードローブをデジタル化しよう</h2>
            <p className="text-muted-foreground mb-8 max-w-lg mx-auto">
              無料で始められる。クレジットカード不要。
            </p>
            <Link
              href="/auth?mode=signup"
              className="inline-flex items-center justify-center rounded-lg bg-primary px-8 py-4 text-lg font-semibold text-primary-foreground shadow-lg hover:bg-primary/90 transition-all"
            >
              <ArrowRight size={20} className="mr-2" />
              無料でアカウント作成
            </Link>
          </div>
        </div>
      </section>

      {/* フッター */}
      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-primary" />
            <span className="font-semibold">stylistai</span>
          </div>
          <p className="text-xs text-muted-foreground">
            個人利用のためのワードローブアプリ
          </p>
        </div>
      </footer>
    </div>
  )
}
