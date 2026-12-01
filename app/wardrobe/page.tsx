"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Plus, Camera, Shirt, Tag, RefreshCw } from "lucide-react"

export default function WardrobePage() {
  const supabase = createClient()
  const router = useRouter()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [analysis, setAnalysis] = useState<any>(null)
  const [itemName, setItemName] = useState("")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true

    const checkAuthAndFetch = async () => {
      const { data } = await supabase.auth.getSession()
      if (!mounted) return
      if (!data.session) {
        router.push("/auth")
        return
      }
      fetchItems()
    }

    checkAuthAndFetch()

    return () => {
      mounted = false
    }
  }, [])

  const fetchItems = async () => {
    const { data, error } = await supabase
      .from("wardrobe_items")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setItems(data || [])
    }
    setLoading(false)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] || null
    setFile(selectedFile)
    if (selectedFile) {
      setPreview(URL.createObjectURL(selectedFile))
      setAnalysis(null)
      setItemName("")
    }
  }

  const uploadItem = async () => {
    if (!file || !preview) return
    setUploading(true)
    setError(null)

    try {
      const fileExt = file.name.split(".").pop()
      const fileName = `${Date.now()}.${fileExt}`
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("wardrobe-images")
        .upload(fileName, file, { cacheControl: "3600", upsert: false })

      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage
        .from("wardrobe-images")
        .getPublicUrl(uploadData.path)

      // AI解析を呼び出し
      const { data: aiResult, error: aiError } = await supabase.functions.invoke(
        "wardrobe-analyze",
        { body: { imageUrl: urlData.publicUrl, fileName } }
      )

      if (aiError) throw aiError

      const aiAnalysis = aiResult?.analysis || {}

      // データベースに保存
      const { error: insertError } = await supabase.from("wardrobe_items").insert({
        name: itemName || aiAnalysis.sub_category || "Untitled Item",
        category: aiAnalysis.category || "other",
        sub_category: aiAnalysis.sub_category || "",
        colors: aiAnalysis.colors || [],
        season: aiAnalysis.season || [],
        occasion_tags: aiAnalysis.occasion_tags || [],
        image_url: urlData.publicUrl,
        clean_image_url: urlData.publicUrl,
        ai_tags: aiAnalysis,
        ai_confidence: aiAnalysis.ai_confidence || 0,
      })

      if (insertError) throw insertError

      setFile(null)
      setPreview(null)
      setAnalysis(null)
      setItemName("")
      setUploading(false)
      fetchItems()
    } catch (err: any) {
      setError(err.message || "アップロードに失敗しました")
      setUploading(false)
    }
  }

  const deleteItem = async (id: string) => {
    if (!confirm("このアイテムを削除しますか？")) return
    const { error } = await supabase.from("wardrobe_items").delete().eq("id", id)
    if (error) {
      setError(error.message)
    } else {
      fetchItems()
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64">読み込み中...</div>

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8 pt-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">デジタルワードローブ</h1>
          <p className="text-muted-foreground">持ち物を登録して、AIコーデの素材にしよう</p>
        </div>
        <button
          onClick={() => document.getElementById("file-input")?.click()}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={20} />
          服を追加
        </button>
        <input
          id="file-input"
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
          {error}
        </div>
      )}

      {/* アップロードプレビュー & AI解析 */}
      {preview && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="col-span-1 md:col-span-1">
            <div className="aspect-square rounded-xl border-2 border-dashed overflow-hidden relative bg-muted">
              <img src={preview} alt="プレビュー" className="w-full h-full object-cover" />
              {analysis && (
                <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white">
                  <h3 className="font-bold mb-2">AI解析結果</h3>
                  <div className="text-left space-y-2">
                    <p><strong>カテゴリ:</strong> {analysis.category}</p>
                    <p><strong>種類:</strong> {analysis.sub_category}</p>
                    <p><strong>色:</strong> {(analysis.colors as any[] || []).map((c: any) => c.name).join("、")}</p>
                    <p><strong>シーズン:</strong> {(analysis.season as string[] || []).join("、")}</p>
                    <p><strong>タグ:</strong> {(analysis.occasion_tags as string[] || []).join("、")}</p>
                    <p><strong>確信度:</strong> {analysis.ai_confidence}%</p>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="col-span-1 md:col-span-2 space-y-4">
            <div className="card p-6">
              <h2 className="font-semibold mb-4">アイテム情報</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">アイテム名</label>
                  <input
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                    placeholder="例: 白いコットンTシャツ"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">ブランド</label>
                  <input
                    type="text"
                    className="w-full border rounded-lg px-3 py-2"
                    placeholder="任意"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={uploadItem}
                disabled={uploading || !file}
                className="btn-primary flex-1 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {uploading ? (
                  <RefreshCw size={18} className="animate-spin" />
                ) : (
                  <Camera size={18} />
                )}
                {uploading ? "アップロード中…" : "AI解析して保存"}
              </button>
              <button
                onClick={() => { setFile(null); setPreview(null); setAnalysis(null); setItemName("") }}
                className="btn-outline flex-1"
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ワードローブ一覧 */}
      <div>
        <h2 className="text-lg font-semibold mb-4">マイワードローブ ({items.length}件)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {items.map((item) => (
            <div key={item.id} className="card p-3 group relative">
              <div className="aspect-square rounded-lg overflow-hidden mb-3 relative">
                <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                <button
                  onClick={(e) => { e.stopPropagation(); deleteItem(item.id) }}
                  className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1 hover:bg-black/70 transition"
                >
                  ✕
                </button>
                <div className="absolute bottom-2 left-2 bg-black/50 text-white text-xs rounded px-2 py-1">
                  {item.category}
                </div>
              </div>
              <h3 className="font-medium truncate">{item.name}</h3>
              <p className="text-xs text-muted-foreground truncate">{item.sub_category || ""}</p>
              <div className="flex gap-1 mt-2">
                {(item.colors as any[] || []).slice(0, 3).map((c: any, i: number) => (
                  <span key={i} className="w-2 h-2 rounded-full" style={{ backgroundColor: c.hex || "#ccc" }}></span>
                ))}
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              <Camera size={48} className="mx-auto mb-4 opacity-50" />
              <p>まだアイテムがありません。まずは服を追加してください。</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
