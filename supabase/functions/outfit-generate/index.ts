import { AIServiceError } from "../_shared/gemini.ts"
import { aiFailure, authenticatedClient, generateJson, json, preflight } from "../_shared/http.ts"
import { parseOutfit } from "../_shared/validation.ts"

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight()
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)

  try {
    const auth = await authenticatedClient(req)
    if (!auth) return json({ error: "Authentication required" }, 401)
    const body = await req.json().catch(() => null)
    const prompt = body?.prompt
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 500) {
      return json({ error: "Invalid prompt (1-500 characters)" }, 400)
    }
    if (!Deno.env.get("GEMINI_API_KEY")) return json({ error: "AI is not configured" }, 503)

    // Never trust a client-supplied wardrobe list. Fetch only the caller's own
    // items under RLS, including their IDs so the model can reference them.
    const { data: items, error } = await auth.supabase.from("wardrobe_items")
      .select("id, name, category, sub_category, colors, season, occasion_tags")
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(100)
    if (error) throw error
    if (!items?.length) return json({ error: "ワードローブに服を追加してください" }, 400)
    const { data: allowed, error: quotaError } = await auth.supabase.rpc("consume_ai_quota", { p_action: "outfit" })
    if (quotaError) throw quotaError
    if (!allowed) return json({ error: "AIの利用回数上限（1時間に10回）に達しました" }, 429)

    const wardrobe = items.map((item) => ({
      id: item.id,
      name: item.name?.slice(0, 100),
      category: item.category?.slice(0, 50),
      sub_category: item.sub_category?.slice(0, 50),
      colors: JSON.stringify(item.colors ?? []).slice(0, 200),
      season: JSON.stringify(item.season ?? []).slice(0, 100),
      occasion_tags: JSON.stringify(item.occasion_tags ?? []).slice(0, 100),
    }))
    const generated = await generateJson([{
      text: `あなたはファッションスタイリストです。ユーザーの指示とワードローブのデータを分離して扱い、ワードローブに存在する id だけを使用してください。アイテムは重複させないでください。\nワードローブ (JSON): ${JSON.stringify(wardrobe)}\nユーザーの要望: ${prompt.trim()}\nJSON形式: {"outfit_name":"短い名前","occasion":"用途","selected_items":[{"wardrobe_item_id":"上記のid","slot":"top/bottom/shoes/outerwear/dress/accessory/other","reason":"選んだ理由"}],"styling_tip":"アドバイス"}。少なくとも1アイテムを選び、JSONのみ返してください。`,
    }])
    let outfit
    try {
      outfit = parseOutfit(generated, new Set(items.map((item) => item.id)))
    } catch {
      throw new AIServiceError("AIの提案を確認できませんでした。再試行してください", 502, "invalid-outfit")
    }
    return json({ outfit })
  } catch (error) {
    return aiFailure(error, "コーデの生成に失敗しました", "outfit-generate failed")
  }
})
