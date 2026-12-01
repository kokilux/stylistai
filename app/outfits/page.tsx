"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { invokeFunction } from "@/lib/supabase/functions"
import { signedImageUrls, storagePath } from "@/lib/wardrobe-images"
import { parseOutfit, type AIOutfit } from "@/supabase/functions/_shared/validation"
import { ArrowRight, Shirt, Sparkles, Check, X } from "lucide-react"

type WardrobeItem = {
  id: string
  name: string
  category: string | null
  image_url: string | null
}

type SavedOutfit = {
  id: string
  name: string
  occasion: string | null
  is_ai_generated: boolean
  created_at: string
  outfit_items: { wardrobe_items: WardrobeItem | null }[]
}

export default function OutfitsPage() {
  const supabase = createClient()
  const router = useRouter()
  const [wardrobeItems, setWardrobeItems] = useState<WardrobeItem[]>([])
  const [outfits, setOutfits] = useState<SavedOutfit[]>([])
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [prompt, setPrompt] = useState("")
  const [selectedOutfit, setSelectedOutfit] = useState<{ outfit: AIOutfit; prompt: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sessionUserId, setSessionUserId] = useState<string | null>(null)

  const loadOutfits = useCallback(async () => {
    const { data, error } = await supabase.from("outfits")
      .select("id, name, occasion, is_ai_generated, created_at, outfit_items(wardrobe_items(id, name, category, image_url))")
      .order("created_at", { ascending: false })
    if (error) throw error
    // Without generated Database types, PostgREST infers the nested relation
    // as an array; wardrobe_items is a single FK target at runtime.
    return (data ?? []) as unknown as SavedOutfit[]
  }, [supabase])

  const refreshOutfits = async (userId: string) => {
    const saved = await loadOutfits()
    const paths = saved.flatMap((outfit) => outfit.outfit_items.map((item) => item.wardrobe_items?.image_url ?? null))
    const urls = await signedImageUrls(supabase, paths, userId, process.env.NEXT_PUBLIC_SUPABASE_URL!)
    setImageUrls((existing) => ({ ...existing, ...urls }))
    setOutfits(saved)
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (!active) return
        if (authError || !user) {
          router.replace("/auth")
          return
        }
        setSessionUserId(user.id)
        const [wardrobe, saved] = await Promise.all([
          supabase.from("wardrobe_items").select("id, name, category, image_url")
            .order("created_at", { ascending: false }),
          loadOutfits(),
        ])
        if (wardrobe.error) throw wardrobe.error
        const owned = (wardrobe.data ?? []) as WardrobeItem[]
        const paths = [
          ...owned.map((item) => item.image_url),
          ...saved.flatMap((outfit) => outfit.outfit_items.map((item) => item.wardrobe_items?.image_url ?? null)),
        ]
        const urls = await signedImageUrls(supabase, paths, user.id, process.env.NEXT_PUBLIC_SUPABASE_URL!)
        if (active) {
          setWardrobeItems(owned)
          setOutfits(saved)
          setImageUrls(urls)
        }
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : "データの取得に失敗しました")
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [loadOutfits, router, supabase])

  const generateOutfit = async () => {
    if (!prompt.trim() || !sessionUserId || generating) return
    if (!wardrobeItems.length) {
      setError("ワードローブにアイテムを追加してからコーデを作成してください")
      return
    }
    setGenerating(true)
    setError(null)
    setSelectedOutfit(null)
    const requestedPrompt = prompt.trim()
    try {
      // The Edge Function reads the caller's wardrobe under RLS; do not send
      // client-supplied item data or trust model-generated IDs on the client.
      const result = await invokeFunction<{ outfit: unknown }>("outfit-generate", { prompt: requestedPrompt })
      const outfit = parseOutfit(result?.outfit, new Set(wardrobeItems.map((item) => item.id)))
      setSelectedOutfit({ outfit, prompt: requestedPrompt })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "コーデ生成に失敗しました")
    } finally {
      setGenerating(false)
    }
  }

  const saveOutfit = async () => {
    if (!selectedOutfit || !sessionUserId || saving) return
    setSaving(true)
    setError(null)
    try {
      // A security-invoker SQL RPC validates ownership and inserts both tables
      // atomically, so a failed item insert cannot leave an empty outfit.
      const { error } = await supabase.rpc("create_outfit_with_items", {
        p_name: selectedOutfit.outfit.outfit_name,
        p_occasion: selectedOutfit.outfit.occasion,
        p_ai_prompt: selectedOutfit.prompt,
        p_items: selectedOutfit.outfit.selected_items.map(({ wardrobe_item_id, slot }) => ({
          wardrobe_item_id, slot,
        })),
      })
      if (error) throw error
      setSelectedOutfit(null)
      setPrompt("")
      await refreshOutfits(sessionUserId)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "コーデの保存に失敗しました")
    } finally {
      setSaving(false)
    }
  }

  const deleteOutfit = async (id: string) => {
    if (!sessionUserId || !window.confirm("このコーデを削除しますか？")) return
    setError(null)
    const { error } = await supabase.from("outfits").delete().eq("id", id)
    if (error) {
      setError(error.message)
    } else {
      try {
        await refreshOutfits(sessionUserId)
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "データの再取得に失敗しました")
      }
    }
  }

  const imageFor = (item: WardrobeItem) => {
    const path = storagePath(item.image_url, process.env.NEXT_PUBLIC_SUPABASE_URL!)
    return path ? imageUrls[path] : undefined
  }

  if (loading) return <div role="status" className="flex items-center justify-center h-64">読み込み中…</div>

  return (
    <main className="max-w-5xl mx-auto p-6 space-y-8 pt-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">AIコーデ作成</h1>
          <p className="text-muted-foreground">やりたい雰囲気を伝えると、ワードローブからAIがコーデを組みます</p>
        </div>
        <Link href="/wardrobe" className="btn-outline flex items-center gap-2">
          <Shirt size={18} />ワードローブを見る
        </Link>
      </div>

      {error && <div role="alert" className="p-4 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}

      <section className="card p-6" aria-label="AIコーデ生成">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles size={20} className="text-yellow-500" />
          <h2 className="font-semibold">AIにコーデを頼む</h2>
        </div>
        <div className="space-y-4">
          <div>
            <label htmlFor="outfit-prompt" className="block text-sm font-medium mb-2">どんなコーデがいい？</label>
            <textarea id="outfit-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)}
              rows={3} maxLength={500} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-ring"
              placeholder="例：デートに着ていく春らしいコーデ、オフィスで使える落ち着いたスタイル…" />
          </div>
          <p className="text-xs text-muted-foreground">ワードローブ: {wardrobeItems.length} アイテム登録済み</p>
          <button onClick={generateOutfit} disabled={generating || !prompt.trim() || !wardrobeItems.length}
            className="btn-primary w-full gap-2">
            <ArrowRight size={18} className={generating ? "animate-spin" : ""} />
            {generating ? "AIが考え中…" : "コーデを生成"}
          </button>
        </div>
      </section>

      {selectedOutfit && (
        <section className="card p-6" aria-label="AI提案プレビュー">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-lg">{selectedOutfit.outfit.outfit_name}</h2>
              <p className="text-sm text-muted-foreground">{selectedOutfit.outfit.occasion}</p>
            </div>
            <button onClick={() => setSelectedOutfit(null)} aria-label="提案を閉じる" className="btn-ghost"><X size={20} /></button>
          </div>
          <h3 className="font-medium mb-2">選ばれたアイテム</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {selectedOutfit.outfit.selected_items.map((item) => {
              const garment = wardrobeItems.find((wardrobeItem) => wardrobeItem.id === item.wardrobe_item_id)
              const image = garment && imageFor(garment)
              return (
                <div key={item.wardrobe_item_id} className="p-3 rounded-lg border bg-muted/50">
                  <div className="aspect-square rounded overflow-hidden mb-2 bg-white">
                    {image ? <img src={image} alt={garment?.name || "服"} className="w-full h-full object-cover" />
                      : <div className="h-full flex items-center justify-center text-xs">画像なし</div>}
                  </div>
                  <h4 className="font-medium text-sm truncate">{garment?.name || "不明"}</h4>
                  <p className="text-xs text-muted-foreground">{garment?.category} / {item.slot}</p>
                  <p className="text-xs text-primary mt-1">{item.reason}</p>
                </div>
              )
            })}
          </div>
          {selectedOutfit.outfit.styling_tip && (
            <div className="p-4 rounded-lg bg-accent/50 mt-4">
              <h3 className="font-medium mb-2">スタイリングアドバイス</h3>
              <p className="text-sm">{selectedOutfit.outfit.styling_tip}</p>
            </div>
          )}
          <div className="flex gap-3 mt-4">
            <button onClick={saveOutfit} disabled={saving} className="btn-primary flex-1 gap-2">
              <Check size={18} />{saving ? "保存中…" : "このコーデを保存"}
            </button>
            <button onClick={() => setSelectedOutfit(null)} disabled={saving} className="btn-outline flex-1">やり直す</button>
          </div>
        </section>
      )}

      <section aria-label="保存済みコーデ">
        <h2 className="text-lg font-semibold mb-4">保存済みコーデ ({outfits.length}件)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {outfits.map((outfit) => {
            const garments = (outfit.outfit_items ?? []).map((item) => item.wardrobe_items).filter((item): item is WardrobeItem => !!item)
            return (
              <div key={outfit.id} className="card p-3 group">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-medium truncate">{outfit.name}</h3>
                  <button onClick={() => deleteOutfit(outfit.id)} aria-label={`${outfit.name}を削除`}
                    className="text-destructive hover:text-destructive/80">✕</button>
                </div>
                <div className="flex h-24 mb-3 overflow-hidden rounded-lg border bg-muted">
                  {garments.slice(0, 4).map((item) => {
                    const image = imageFor(item)
                    return image ? <img key={item.id} src={image} alt={item.name} className="w-16 h-16 object-cover border-r border-white" /> : null
                  })}
                  {garments.length > 4 && <div className="w-16 h-16 flex items-center justify-center text-xs">+{garments.length - 4}</div>}
                </div>
                <p className="text-xs text-muted-foreground truncate">{outfit.occasion || ""}</p>
                <p className="text-xs text-muted-foreground">
                  {outfit.is_ai_generated ? "AI生成" : "手動作成"} ・ {new Date(outfit.created_at).toLocaleDateString("ja-JP")}
                </p>
              </div>
            )
          })}
          {!outfits.length && <p className="col-span-full text-center py-8 text-muted-foreground">まだコーデがありません。AIにコーデを頼んでみましょう。</p>}
        </div>
      </section>
    </main>
  )
}
