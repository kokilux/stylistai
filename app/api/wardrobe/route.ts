import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { errorMessage } from "@/lib/supabase/errors"
import { signedImageUrls } from "@/lib/wardrobe-images"

export const dynamic = "force-dynamic"

const privateHeaders = { "Cache-Control": "private, no-store" }

// If the browser cannot reach PostgREST directly, the wardrobe may still be
// read through this same-origin route. It uses the caller's Auth cookie and RLS,
// never a service-role key. Never return SQL messages or another user's rows.
export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: "ログイン状態を確認できません。再度ログインしてください" },
      { status: 401, headers: privateHeaders })
  }

  const { data, error, status } = await supabase.from("wardrobe_items")
    .select("id, name, brand, category, sub_category, colors, image_url, ai_tags")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
  if (error) {
    const fallback = status === 0 ? "サーバーからデータベースに接続できませんでした" :
      `ワードローブの取得に失敗しました（データベース HTTP ${status}）`
    return NextResponse.json({ error: errorMessage(error, fallback) },
      { status: error.code === "42501" ? 403 : 502, headers: privateHeaders })
  }

  const wardrobeItems = data ?? []
  try {
    const urls = await signedImageUrls(supabase, wardrobeItems.map((item) => item.image_url),
      user.id, process.env.NEXT_PUBLIC_SUPABASE_URL!)
    return NextResponse.json({ wardrobeItems, urls }, { headers: privateHeaders })
  } catch {
    // Missing signed URLs must not prevent the user from seeing their items.
    return NextResponse.json({ wardrobeItems, urls: {}, warning: "画像の表示用URLを取得できませんでした" },
      { headers: privateHeaders })
  }
}
