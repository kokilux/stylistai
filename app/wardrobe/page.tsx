"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { invokeFunction } from "@/lib/supabase/functions"
import { errorMessage } from "@/lib/supabase/errors"
import { IMAGE_TYPES, MAX_IMAGE_BYTES, signedImageUrls, storagePath, WARDROBE_BUCKET } from "@/lib/wardrobe-images"
import { parseAnalysis, type Analysis } from "@/supabase/functions/_shared/validation"
import WardrobeAnalysisResult from "@/components/wardrobe-analysis-result"
import { Plus, Camera, RefreshCw, LayoutGrid } from "lucide-react"
import styles from "./wardrobe-lab.module.css"

type WardrobeItem = {
  id: string
  name: string
  brand: string | null
  category: string | null
  sub_category: string | null
  colors: Analysis["colors"] | null
  ai_tags?: unknown
  image_url: string | null // bucket-relative path (older rows may contain public URLs)
}

type WardrobeResult = {
  wardrobeItems: WardrobeItem[]
  urls: Record<string, string>
  warning?: string
}

type UploadPhase = "ready" | "uploading" | "analyzing" | "saving" | "saved"
const phaseLabels: Record<UploadPhase, string> = {
  ready: "AI解析して保存", uploading: "画像をアップロード中…", analyzing: "Geminiで解析中…",
  saving: "ワードローブに保存中…", saved: "AI解析して保存",
}
const phaseMessages: Record<UploadPhase, string> = {
  ready: "画像を選ぶと解析できます。Geminiのキーはサーバー側で管理されます。",
  uploading: "本人専用の非公開ストレージへ画像をアップロードしています。",
  analyzing: "Geminiが服の特徴を読み取っています。画面を開いたままお待ちください。",
  saving: "解析結果をあなたのワードローブに保存しています。",
  saved: "ワードローブに保存された解析結果を表示しています。",
}

function savedAnalysis(item: WardrobeItem): Analysis | null {
  const tags = item.ai_tags
  if (!tags || typeof tags !== "object" || Array.isArray(tags)) return null
  // parseAnalysis fills in optional AI fields for live responses. For a stored
  // item, require the full payload so older partial rows never appear as a
  // confident "0%" analysis that wasn't actually saved.
  const fields = ["category", "sub_category", "colors", "season", "occasion_tags", "ai_confidence"]
  if (fields.some((field) => !Object.hasOwn(tags, field) || (tags as Record<string, unknown>)[field] == null)) {
    return null
  }
  try {
    return parseAnalysis(tags)
  } catch {
    return null
  }
}

export default function WardrobePage() {
  const supabase = createClient()
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const inFlight = useRef(false)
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
  const [recentResult, setRecentResult] = useState<{ analysis: Analysis; savedName: string; imagePath: string; itemId?: string } | null>(null)
  const [phase, setPhase] = useState<UploadPhase>("ready")
  const [dragging, setDragging] = useState(false)

  const loadItems = useCallback(async (userId: string): Promise<WardrobeResult> => {
    const { data, error, status } = await supabase.from("wardrobe_items")
      .select("id, name, brand, category, sub_category, colors, image_url, ai_tags")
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

  const selectFile = (selected: File) => {
    setDragging(false)
    setError(null)
    setRecentResult(null)
    setPhase("ready")
    if (!Object.hasOwn(IMAGE_TYPES, selected.type) || selected.size === 0 || selected.size > MAX_IMAGE_BYTES) {
      clearFile()
      setError("JPEG・PNG・WebP 形式の5MB以下の画像を選んでください")
      return
    }
    setFile(selected)
    setPreview(URL.createObjectURL(selected))
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files?.[0]) selectFile(event.target.files[0])
  }

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    if (!uploading && event.dataTransfer.files?.[0]) selectFile(event.dataTransfer.files[0])
  }

  const uploadItem = async () => {
    if (!file || !sessionUserId || inFlight.current) return
    inFlight.current = true
    setUploading(true)
    setPhase("uploading")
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

      setPhase("analyzing")
      const result = await invokeFunction<{ analysis: unknown }>("wardrobe-analyze", { imagePath: path })
      const analysis = parseAnalysis(result?.analysis)
      const savedName = itemName.trim() || analysis.sub_category || "アイテム"
      setPhase("saving")
      const { error: insertError } = await supabase.from("wardrobe_items").insert({
        user_id: sessionUserId,
        name: savedName,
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
      setRecentResult({ analysis, savedName, imagePath: path })
      setPhase("saved")
      clearFile()
      // The row was already committed. A subsequent read failure must not
      // present it as a failed save or attempt to delete its image.
      try {
        await refreshItems(sessionUserId)
      } catch (err: unknown) {
        setError(`保存は完了しましたが、一覧を更新できませんでした。${errorMessage(err, "再読み込みしてください")}`)
      }
    } catch (err: unknown) {
      let message = errorMessage(err, "アップロードに失敗しました")
      if (uploadedPath) {
        try {
          const { error: cleanupError } = await supabase.storage.from(WARDROBE_BUCKET).remove([uploadedPath])
          if (cleanupError) message += "（画像の後片付けにも失敗しました）"
        } catch {
          message += "（画像の後片付けにも失敗しました）"
        }
      }
      setPhase("ready")
      setError(message)
    } finally {
      inFlight.current = false
      setUploading(false)
    }
  }

  const showSavedResult = (item: WardrobeItem, analysis: Analysis, path: string | null) => {
    if ((file || itemName || brand) &&
        !window.confirm("編集中の画像と入力内容を破棄して、保存済みの解析結果を表示しますか？")) return
    clearFile()
    setError(null)
    setRecentResult({ analysis, savedName: item.name, imagePath: path ?? "", itemId: item.id })
    setPhase("saved")
    document.getElementById("analysis-result")?.scrollIntoView?.({ block: "start" })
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
    if (item.id === recentResult?.itemId || (path && path === recentResult?.imagePath)) {
      setRecentResult(null)
      setPhase("ready")
    }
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
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.intro}>
          <div className={styles.introCopy}>
            <p className={styles.eyebrow}><span className={styles.eyebrowLine} /> PRIVATE WARDROBE / IMAGE INTELLIGENCE</p>
            <h1 className={styles.introTitle}>服の写真を、<br /><em>データに変える。</em></h1>
            <p className={styles.lead}>写真を1枚選んで、Geminiが服の種類・色・シーズンを読み取り、あなたのワードローブに保存します。</p>
            <button type="button" className={styles.quickButton} disabled={uploading}
              onClick={() => fileInput.current?.click()}><Plus size={16} />服を追加</button>
          </div>
          <div className={styles.introStamp} aria-hidden="true">
            <span className={styles.stampIcon}>✳</span><span>SINGLE<br />GARMENT<br />ANALYSIS</span>
          </div>
        </header>

        {error && <div role="alert" className={styles.alert}>{error}</div>}

        <div className={styles.workspace}>
          <section className={styles.panel} aria-labelledby="upload-heading">
            <div className={styles.panelHeading}>
              <div><span className={styles.stepNumber}>01 / INPUT</span><h2 id="upload-heading">画像を選ぶ</h2></div>
              <span className={styles.panelHint}>JPEG · PNG · WEBP</span>
            </div>
            <label htmlFor="wardrobe-photo"
              className={`${styles.dropZone} ${dragging ? styles.dragging : ""} ${preview ? styles.hasPreview : ""} ${uploading ? styles.dropDisabled : ""}`}
              onDragOver={(event) => { event.preventDefault(); if (!uploading) setDragging(true) }}
              onDragLeave={() => setDragging(false)} onDrop={handleDrop}>
              <input id="wardrobe-photo" ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange} disabled={uploading} className="sr-only" aria-label="服の画像を選択" />
              {preview ? <img src={preview} alt="選択した服のプレビュー" className={styles.preview} /> : (
                <span className={styles.dropPlaceholder}>
                  <span className={styles.uploadSymbol} aria-hidden="true">↥</span>
                  <strong>画像をここにドロップ</strong><span>またはクリックしてファイルを選択</span>
                  <small>服が1点はっきり写っている画像 · 最大5 MB</small>
                </span>
              )}
            </label>
            <p className={styles.fileLabel} aria-live="polite">
              {file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB` : "まだ画像が選択されていません"}
            </p>

            <div className={styles.detailsSection}>
              <span className={styles.stepNumber}>02 / DETAILS</span><h3>アイテム情報</h3>
              <div className={styles.detailsGrid}>
                <div>
                  <label htmlFor="item-name" className={styles.fieldLabel}>アイテム名（任意）</label>
                  <input id="item-name" type="text" maxLength={100} value={itemName} disabled={uploading}
                    onChange={(event) => setItemName(event.target.value)} className={styles.textInput} placeholder="例：白いコットンTシャツ" />
                </div>
                <div>
                  <label htmlFor="brand" className={styles.fieldLabel}>ブランド（任意）</label>
                  <input id="brand" type="text" maxLength={100} value={brand} disabled={uploading}
                    onChange={(event) => setBrand(event.target.value)} className={styles.textInput} placeholder="例：無印良品" />
                </div>
              </div>
              <p className={styles.finePrint}>アイテム名が空欄の場合は、AIが読み取った名称を使用します。</p>
            </div>
            <div className={styles.actions}>
              <button type="button" onClick={uploadItem} disabled={!file || uploading || !sessionUserId}
                className={styles.analyzeButton}>
                {uploading ? <RefreshCw size={18} className="animate-spin" aria-hidden="true" /> :
                  <Camera size={18} aria-hidden="true" />}
                {phaseLabels[phase]}
              </button>
              {file && <button type="button" onClick={() => { clearFile(); setRecentResult(null); setPhase("ready") }}
                disabled={uploading} className={styles.cancelButton}>キャンセル</button>}
            </div>
            <p className={`${styles.status} ${phase === "saved" ? styles.successStatus : ""}`} role="status" aria-live="polite">
              {phaseMessages[phase]}
            </p>
          </section>
          <WardrobeAnalysisResult analysis={recentResult?.analysis ?? null} savedName={recentResult?.savedName}
            working={uploading} hasFile={!!file} />
        </div>
        <div className={styles.footer}>
          <span>PRIVATE WARDROBE · SIGNED STORAGE · GEMINI</span>
          <span>写真と解析結果はあなたのワードローブに保存されます。Gemini APIキーはブラウザに渡しません。</span>
        </div>

        <section aria-label="マイワードローブ" className={styles.collection}>
          <div className={styles.collectionHeading}>
            <div><span className={styles.stepNumber}>YOUR COLLECTION</span><h2>マイワードローブ ({items.length}件)</h2></div>
            <p>登録した服はここから確認・削除できます</p>
          </div>
          {loading ? <p role="status">読み込み中…</p> : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {items.map((item) => {
                const path = storagePath(item.image_url, process.env.NEXT_PUBLIC_SUPABASE_URL!)
                const storedAnalysis = savedAnalysis(item)
                return (
                  <div key={item.id} className={`${styles.itemCard} group relative`}>
                    <div className="aspect-square rounded-lg overflow-hidden mb-3 relative bg-muted">
                      {path && imageUrls[path] ? (
                        <img src={imageUrls[path]} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      ) : <div className="h-full flex items-center justify-center text-xs text-muted-foreground">画像なし</div>}
                      <button onClick={() => deleteItem(item)} aria-label={`${item.name}を削除`}
                        className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1">✕</button>
                      <div className={styles.categoryBadge}>{item.category || "other"}</div>
                    </div>
                    <h3 className="font-medium truncate">{item.name}</h3>
                    <p className="text-xs text-muted-foreground truncate">{item.sub_category || ""}</p>
                    <div className="flex gap-1 mt-2">
                      {(item.colors ?? []).slice(0, 3).map((color, index) => (
                        <span key={index} className="w-2 h-2 rounded-full" title={color.name}
                          style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(color.hex) ? color.hex : "#ccd5c8" }} />
                      ))}
                    </div>
                    {storedAnalysis && <button type="button" className={styles.viewButton}
                      aria-label={`${item.name}の解析結果を表示`} aria-controls="analysis-result" disabled={uploading}
                      onClick={() => showSavedResult(item, storedAnalysis, path)}>解析結果を見る ↗</button>}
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
