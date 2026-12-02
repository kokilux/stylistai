"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { invokeFunction } from "@/lib/supabase/functions"
import { errorMessage } from "@/lib/supabase/errors"
import { IMAGE_TYPES, MAX_IMAGE_BYTES, signedImageUrls, storagePath, WARDROBE_BUCKET } from "@/lib/wardrobe-images"
import { parseAnalysis, type Analysis } from "@/supabase/functions/_shared/validation"
import { Plus, Camera, RefreshCw, LayoutGrid } from "lucide-react"

type WardrobeItem = {
  id: string
  name: string
  brand: string | null
  category: string | null
  sub_category: string | null
  colors: Analysis["colors"] | null
  image_url: string | null // bucket-relative path (older rows may contain public URLs)
}

type WardrobeResult = {
  wardrobeItems: WardrobeItem[]
  urls: Record<string, string>
  warning?: string
}

export default function WardrobePage() {
  const supabase = createClient()
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const [items, setItems] = useState<WardrobeItem[]>([])
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [itemName, setItemName] = useState("")
  const [brand, setBrand] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [sessionUserId, setSessionUserId] = useState<string | null>(null)

  const loadItems = useCallback(async (userId: string): Promise<WardrobeResult> => {
    const { data, error, status } = await supabase.from("wardrobe_items")
      .select("id, name, brand, category, sub_category, colors, image_url")
      .order("created_at", { ascending: false })
    if (error) {
      // Postgrest-js represents browser fetch/CORS failures as { code: "",
      // status: 0 }. Auth and Storage can still work when REST is blocked in
      // the browser. Retry this read via a same-origin, RLS-protected route.
      if (status === 0) {
        let response: Response
        try {
          response = await fetch("/api/wardrobe", { cache: "no-store" })
        } catch {
          throw new Error("データ取得サーバーに接続できません。通信状態を確認してください")
        }
        const body: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          const message = body && typeof body === "object" && "error" in body &&
            typeof body.error === "string" ? body.error :
            `ワードローブの取得に失敗しました（サーバー HTTP ${response.status}）`
          throw new Error(message)
        }
        if (!body || typeof body !== "object" || !("wardrobeItems" in body) ||
            !Array.isArray(body.wardrobeItems) || !("urls" in body) ||
            !body.urls || typeof body.urls !== "object" || Array.isArray(body.urls)) {
          throw new Error("データ取得サーバーの応答を確認できませんでした")
        }
        return body as WardrobeResult
      }
      throw new Error(errorMessage(error, `ワードローブの取得に失敗しました（HTTP ${status}）`))
    }
    const wardrobeItems = (data ?? []) as WardrobeItem[]
    try {
      const urls = await signedImageUrls(
        supabase, wardrobeItems.map((item) => item.image_url), userId,
        process.env.NEXT_PUBLIC_SUPABASE_URL!
      )
      return { wardrobeItems, urls }
    } catch {
      // Image signing failing must not hide the wardrobe names and counts.
      return { wardrobeItems, urls: {}, warning: "画像の表示用URLを取得できませんでした" }
    }
  }, [supabase])

  const refreshItems = async (userId: string) => {
    const { wardrobeItems, urls, warning } = await loadItems(userId)
    setItems(wardrobeItems)
    setImageUrls(urls)
    setError(warning ?? null)
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        // getUser verifies the token; refreshSession() needlessly rotates it on
        // every visit and the old mounted-state closure prevented any load.
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (!active) return
        if (authError || !user) {
          router.replace("/auth")
          return
        }
        setSessionUserId(user.id)
        const { wardrobeItems, urls, warning } = await loadItems(user.id)
        if (active) {
          setItems(wardrobeItems)
          setImageUrls(urls)
          setError(warning ?? null)
        }
      } catch (err: unknown) {
        if (active) setError(errorMessage(err, "データの取得に失敗しました"))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [loadItems, router, supabase])

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview) }
  }, [preview])

  const clearFile = () => {
    setFile(null)
    setPreview(null)
    setItemName("")
    setBrand("")
    if (fileInput.current) fileInput.current.value = ""
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0]
    setError(null)
    if (!selected) return
    if (!Object.hasOwn(IMAGE_TYPES, selected.type) || selected.size === 0 || selected.size > MAX_IMAGE_BYTES) {
      clearFile()
      setError("JPEG・PNG・WebP 形式の5MB以下の画像を選んでください")
      return
    }
    setFile(selected)
    setPreview(URL.createObjectURL(selected))
  }

  const uploadItem = async () => {
    if (!file || !sessionUserId || uploading) return
    setUploading(true)
    setError(null)
    let uploadedPath: string | null = null
    try {
      if (!Object.hasOwn(IMAGE_TYPES, file.type) || file.size === 0 || file.size > MAX_IMAGE_BYTES) {
        throw new Error("無効な画像です")
      }
      const path = `${sessionUserId}/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`
      const { error: uploadError } = await supabase.storage.from(WARDROBE_BUCKET)
        .upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false })
      if (uploadError) throw uploadError
      uploadedPath = path

      const result = await invokeFunction<{ analysis: unknown }>("wardrobe-analyze", { imagePath: path })
      const analysis = parseAnalysis(result?.analysis)
      const { error: insertError } = await supabase.from("wardrobe_items").insert({
        user_id: sessionUserId,
        name: itemName.trim() || analysis.sub_category || "アイテム",
        brand: brand.trim() || null,
        category: analysis.category,
        sub_category: analysis.sub_category,
        colors: analysis.colors,
        season: analysis.season,
        occasion_tags: analysis.occasion_tags,
        image_url: path,
        ai_tags: analysis,
        ai_confidence: analysis.ai_confidence,
      })
      if (insertError) throw insertError
      uploadedPath = null // the DB row now owns the image
      clearFile()
      await refreshItems(sessionUserId)
    } catch (err: unknown) {
      let message = errorMessage(err, "アップロードに失敗しました")
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from(WARDROBE_BUCKET).remove([uploadedPath])
        if (cleanupError) message += "（画像の後片付けにも失敗しました）"
      }
      setError(message)
    } finally {
      setUploading(false)
    }
  }

  const deleteItem = async (item: WardrobeItem) => {
    if (!sessionUserId || !window.confirm("この服を削除しますか？保存済みコーデからも削除されます。")) return
    setError(null)
    const { error } = await supabase.from("wardrobe_items").delete().eq("id", item.id)
    if (error) {
      setError(error.message)
      return
    }
    const path = storagePath(item.image_url, process.env.NEXT_PUBLIC_SUPABASE_URL!)
    if (path?.startsWith(`${sessionUserId}/`)) {
      const { error: removeError } = await supabase.storage.from(WARDROBE_BUCKET).remove([path])
      if (removeError) setError("服は削除されましたが、画像の削除に失敗しました")
    }
    try {
      await refreshItems(sessionUserId)
    } catch (err: unknown) {
      setError(errorMessage(err, "データの再取得に失敗しました"))
    }
  }

  return (
    <main className="min-h-screen bg-background pt-20">
      <div className="max-w-5xl mx-auto p-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">デジタルワードローブ</h1>
            <p className="text-muted-foreground text-sm">持っている服を登録して、AIコーデの素材にしよう</p>
          </div>
          <button onClick={() => fileInput.current?.click()} className="btn-primary flex items-center gap-2">
            <Plus size={20} />服を追加
          </button>
          <input
            ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange} className="sr-only" aria-label="服の画像を選択"
          />
        </div>

        {error && <div role="alert" className="p-4 rounded-xl bg-destructive/10 text-destructive text-sm">{error}</div>}

        {preview && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="aspect-square rounded-xl border-2 border-dashed overflow-hidden bg-muted">
              <img src={preview} alt="選択した服のプレビュー" className="w-full h-full object-cover" />
            </div>
            <div className="md:col-span-2 space-y-4">
              <div className="card p-6 space-y-4">
                <h2 className="font-semibold">アイテム情報</h2>
                <div>
                  <label htmlFor="item-name" className="block text-sm font-medium mb-1">アイテム名</label>
                  <input id="item-name" type="text" maxLength={100} value={itemName}
                    onChange={(e) => setItemName(e.target.value)} className="input" placeholder="例: 白いコットンTシャツ" />
                </div>
                <div>
                  <label htmlFor="brand" className="block text-sm font-medium mb-1">ブランド（任意）</label>
                  <input id="brand" type="text" maxLength={100} value={brand}
                    onChange={(e) => setBrand(e.target.value)} className="input" />
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={uploadItem} disabled={uploading || !sessionUserId}
                  className="btn-primary flex-1 gap-2">
                  {uploading ? <RefreshCw size={18} className="animate-spin" /> : <Camera size={18} />}
                  {uploading ? "アップロード中…" : "AI解析して保存"}
                </button>
                <button onClick={clearFile} disabled={uploading} className="btn-outline flex-1">キャンセル</button>
              </div>
            </div>
          </div>
        )}

        <section aria-label="マイワードローブ">
          <h2 className="text-lg font-semibold mb-4">マイワードローブ ({items.length}件)</h2>
          {loading ? <p role="status">読み込み中…</p> : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {items.map((item) => {
                const path = storagePath(item.image_url, process.env.NEXT_PUBLIC_SUPABASE_URL!)
                return (
                  <div key={item.id} className="card p-3 group relative">
                    <div className="aspect-square rounded-xl overflow-hidden mb-3 relative bg-muted">
                      {path && imageUrls[path] ? (
                        <img src={imageUrls[path]} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      ) : <div className="h-full flex items-center justify-center text-xs text-muted-foreground">画像なし</div>}
                      <button onClick={() => deleteItem(item)} aria-label={`${item.name}を削除`}
                        className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1">✕</button>
                      <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs rounded px-2 py-1">
                        {item.category || "other"}
                      </div>
                    </div>
                    <h3 className="font-medium truncate">{item.name}</h3>
                    <p className="text-xs text-muted-foreground truncate">{item.sub_category || ""}</p>
                    <div className="flex gap-1 mt-2">
                      {(item.colors ?? []).slice(0, 3).map((color, index) => (
                        <span key={index} className="w-2 h-2 rounded-full" title={color.name}
                          style={{ backgroundColor: color.hex || "#ccc" }} />
                      ))}
                    </div>
                  </div>
                )
              })}
              {items.length === 0 && (
                <div className="col-span-full text-center py-16 text-muted-foreground">
                  <LayoutGrid size={48} className="mx-auto mb-4 opacity-30" />
                  <p>まだアイテムがありません。まずは服を追加しましょう。</p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
