"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { ArrowRight, Shirt, Sparkles, Check, X } from "lucide-react"

export default function OutfitsPage() {
  const supabase = createClient()
  const router = useRouter()
  const [wardrobeItems, setWardrobeItems] = useState<any[]>([])
  const [outfits, setOutfits] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [prompt, setPrompt] = useState("")
  const [selectedOutfit, setSelectedOutfit] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const mountedRef = useRef(true)
  const [sessionUserId, setSessionUserId] = useState<string | null>(null)

  useEffect(() => {
    mountedRef.current = true

    const checkAuthAndFetch = async () => {
      // セッションを強制リフレッシュ（クッキーからトークンを確実に取得）
      const { data: sessionData, error: sessionError } =
        await supabase.auth.refreshSession()

      if (!mountedRef.current) return

      if (sessionError || !sessionData.session) {
        router.push("/auth")
        return
      }

      // セッションユーザーIDをstateに保存（INSERT時に使用）
      setSessionUserId(sessionData.session.user.id)
      fetchWardrobe()
      fetchOutfits()
    }

    checkAuthAndFetch()

    return () => {
      mountedRef.current = false
    }
  }, [])

  const fetchWardrobe = async () => {
    const { data, error } = await supabase
      .from("wardrobe_items")
      .select("*")
      .order("created_at", { ascending: false })

    if (!mountedRef.current) return

    if (error) {
      if (error.message?.includes("row-level security")) {
        setError("ログインセッションが無効です。もう一度ログインしてください。")
      } else if (error.message) {
        setError(error.message)
      }
    } else {
      setWardrobeItems(data || [])
    }
  }

  const fetchOutfits = async () => {
    const { data, error } = await supabase
      .from("outfits")
      .select(`, outfit_items(*, wardrobe_items(*))`)
      .order("created_at", { ascending: false })

    if (!mountedRef.current) return

    if (error) {
      if (error.message?.includes("row-level security")) {
        setError("ログインセッションが無効です。もう一度ログインしてください。")
      } else if (error.message) {
        setError(error.message)
      }
    } else {
      setOutfits(data || [])
    }
    setLoading(false)
  }

  const generateOutfit = async () => {
    if (!prompt.trim()) {
      setError("やりたい雰囲気を入力してください")
      return
    }
    if (wardrobeItems.length === 0) {
      setError("ワードローブにアイテムを追加してからコーデを作成してください")
      return
    }
    setGenerating(true)
    setError(null)
    setSelectedOutfit(null)

    try {
      const { data, error } = await supabase.functions.invoke("outfit-generate", {
        body: { wardrobe_items: wardrobeItems, prompt },
      })

      if (error) throw error

      const aiOutfit = data?.outfit || {}
      setSelectedOutfit(aiOutfit)
    } catch (err: any) {
      setError(err.message || "コーデ生成に失敗しました")
    } finally {
      setGenerating(false)
    }
  }

  const saveOutfit = async (aiOutfit: any) => {
    if (!aiOutfit.selected_items || aiOutfit.selected_items.length === 0) return

    setGenerating(true)
    try {
      if (!sessionUserId) throw new Error("ログインセッションが無効です。もう一度ログインしてください。")

      const { data: outfitData, error: outfitError } = await supabase
        .from("outfits")
        .insert({
          user_id: sessionUserId,
          name: aiOutfit.outfit_name || "AI生成コーデ",
          occasion: aiOutfit.occasion || "",
          is_ai_generated: true,
          ai_prompt: prompt,
        })
        .select()
        .single()

      if (outfitError) throw outfitError

      const outfitItems = aiOutfit.selected_items.map((item: any, idx: number) => ({
        outfit_id: outfitData.id,
        wardrobe_item_id: item.wardrobe_item_id,
        slot: item.slot || "other",
        position: idx,
      }))

      const { error: itemsError } = await supabase.from("outfit_items").insert(outfitItems)
      if (itemsError) throw itemsError

      setSelectedOutfit(null)
      setPrompt("")
      fetchOutfits()
    } catch (err: any) {
      setError(err.message || "コーデの保存に失敗しました")
    } finally {
      setGenerating(false)
    }
  }

  const deleteOutfit = async (id: string) => {
    if (!confirm("このコーデを削除しますか？")) return
    const { error } = await supabase.from("outfits").delete().eq("id", id)
    if (error) {
      setError(error.message)
    } else {
      fetchOutfits()
    }
  }

  const getItemById = (id: string) => wardrobeItems.find((i) => i.id === id)

  if (loading) return <div className="flex items-center justify-center h-64">読み込み中...</div>

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8 pt-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">AIコーデ作成</h1>
          <p className="text-muted-foreground">
            やりたい雰囲気を伝えると、ワードローブからAIがコーデを組みます
          </p>
        </div>
        <button
          onClick={() => document.getElementById("wardrobe-link")?.click()}
          className="btn-outline hidden md:flex items-center gap-2"
        >
          <Shirt size={18} />
          ワードローブを見る
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
          {error}
        </div>
      )}

      {/* AIコーデ生成 */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles size={20} className="text-yellow-500" />
          <h2 className="font-semibold">AIにコーデを頼む</h2>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">どんなコーデがいい？</label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-ring"
              placeholder="例：デートに着ていく春らしいコーデ、オフィスで使える落ち着いたスタイル、カジュアルな買い物コーデ..."
            ></textarea>
          </div>
          <p className="text-xs text-muted-foreground">
            ワードローブ: {wardrobeItems.length} アイテム登録済み
          </p>
          <button
            onClick={generateOutfit}
            disabled={generating || !prompt.trim() || wardrobeItems.length === 0}
            className="btn-primary w-full disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {generating ? (
              <ArrowRight size={18} className="animate-spin" />
            ) : (
              <ArrowRight size={18} />
            )}
            {generating ? "AIが考え中…" : "コーデを生成"}
          </button>
        </div>
      </div>

      {/* AI提案プレビュー */}
      {selectedOutfit && (
        <div className="card p-6 animate-in fade-in slide-in-from-right-2 duration-300">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-lg">{selectedOutfit.outfit_name || "AIコーデ"}</h2>
              <p className="text-sm text-muted-foreground">{selectedOutfit.occasion || ""}</p>
            </div>
            <button
              onClick={() => setSelectedOutfit(null)}
              className="btn-ghost"
            >
              <X size={20} />
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <h3 className="font-medium mb-2">選ばれたアイテム</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {(selectedOutfit.selected_items || []).map((item: any, idx: number) => {
                  const wardrobeItem = getItemById(item.wardrobe_item_id)
                  return (
                    <div key={idx} className="p-3 rounded-lg border bg-muted/50">
                      <div className="aspect-square rounded overflow-hidden mb-2 bg-white">
                        {wardrobeItem?.image_url ? (
                          <img src={wardrobeItem.image_url} alt={wardrobeItem.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex h-24 items-center justify-center text-muted-foreground text-xs">
                            画像なし
                          </div>
                        )}
                      </div>
                      <h4 className="font-medium text-sm truncate">{wardrobeItem?.name || "不明"}</h4>
                      <p className="text-xs text-muted-foreground">
                        {wardrobeItem?.category} / {item.slot}
                      </p>
                      <p className="text-xs text-primary mt-1">{item.reason}</p>
                    </div>
                  )
                })}
              </div>
            </div>
            {selectedOutfit.styling_tip && (
              <div className="p-4 rounded-lg bg-accent/50 border border-accent/20">
                <h4 className="font-medium mb-2">スタイリングアドバイス</h4>
                <p className="text-sm">{selectedOutfit.styling_tip}</p>
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => saveOutfit(selectedOutfit)}
                disabled={generating}
                className="btn-primary flex-1 disabled:opacity-50"
              >
                <Check size={18} />
                このコーデを保存
              </button>
              <button
                onClick={() => setSelectedOutfit(null)}
                className="btn-outline flex-1"
              >
                やり直す
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 保存済みコーデ一覧 */}
      <div>
        <h2 className="text-lg font-semibold mb-4">保存済みコーデ ({outfits.length}件)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {outfits.map((outfit) => {
            const items = (outfit.outfit_items || []).map((oi: any) => oi.wardrobe_items).filter(Boolean)
            return (
              <div key={outfit.id} className="card p-3 group relative">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-medium truncate">{outfit.name}</h3>
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteOutfit(outfit.id) }}
                    className="text-destructive hover:text-destructive/80"
                  >
                    ✕
                  </button>
                </div>
                <div className="flex -space-x-2 h-24 mb-3 overflow-hidden rounded-lg border">
                  {items.slice(0, 4).map((item: any) => (
                    <img
                      key={item.id}
                      src={item.image_url}
                      alt={item.name}
                      className="w-16 h-16 object-cover border-r border-white group-hover:border-transparent"
                    />
                  ))}
                  {items.length > 4 && (
                    <div className="w-16 h-16 bg-muted flex items-center justify-center text-xs text-muted-foreground">
                      +{items.length - 4}
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate">{outfit.occasion || ""}</p>
                <p className="text-xs text-muted-foreground">
                  {outfit.is_ai_generated ? "AI生成" : "手動作成"} ・ {new Date(outfit.created_at).toLocaleDateString("ja-JP")}
                </p>
              </div>
            )
          })}
          {outfits.length === 0 && (
            <div className="col-span-full text-center py-8 text-muted-foreground">
              <p>まだコーデがありません。AIにコーデを頼んでみましょう。</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
