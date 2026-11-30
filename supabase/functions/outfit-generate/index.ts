import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { wardrobe_items, prompt } = await req.json()
    const key = Deno.env.get('GEMINI_API_KEY')

    if (!key) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const itemsText = wardrobe_items
      .map(
        (i: any) =>
          `- ${i.name} (${i.category}, ${i.sub_category || ''}, 色: ${JSON.stringify(
            i.colors || []
          )}, シーズン: ${JSON.stringify(i.season || [])}, タグ: ${JSON.stringify(
            i.occasion_tags || []
          )})`
      )
      .join('\n')

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `あなたはファッションスタイリストAIです。以下のワードローブからコーデを提案してJSONで返してください。

ワードローブ:
${itemsText}

ユーザーの要望: ${prompt || 'コーデを提案してください'}

JSON形式: outfit_name, occasion, selected_items: [{wardrobe_item_id, slot: top/bottom/shoes/outerwear/accessory, reason}], styling_tip, confidence: 0-100。JSONのみ返してください。`,
                },
              ],
            },
          ],
        }),
      }
    )

    if (!geminiRes.ok) {
      const t = await geminiRes.text()
      return new Response(JSON.stringify({ error: 'Gemini failed', detail: t }), {
        status: geminiRes.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const result = await geminiRes.json()
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text || '{}'

    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      const m = text.match(/\{[\s\S]*\}/)
      parsed = m ? JSON.parse(m[0]) : { outfit_name: 'コーデ', selected_items: [], confidence: 50 }
    }

    return new Response(JSON.stringify({ success: true, outfit: parsed }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
