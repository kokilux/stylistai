import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "stylistai — AI Personal Stylist & Digital Wardrobe",
  description:
    "Snap your clothes, describe a look, and let AI build the outfit from your own closet.",
  openGraph: {
    title: "stylistai — AI Personal Stylist & Digital Wardrobe",
    description:
      "Snap your clothes, describe a look, and let AI build the outfit from your own closet.",
    type: "website",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
