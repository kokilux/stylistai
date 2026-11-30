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
    const { imageUrl } = await req.json()
    const key = Deno.env.get('GEMINI_API_KEY')

    if (!key) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const imgRes = await fetch(imageUrl)
    if (!imgRes.ok) {
      return new Response(JSON.stringify({ error: 'Failed to fetch image' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const buf = await imgRes.arrayBuffer()
    const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)))
    const ct = imgRes.headers.get('content-type') || 'image/jpeg'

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
                  text: '服の画像を解析してJSONで返してください。category: tops/bottoms/shoes/outerwear/dresses/accessories/other, sub_category, colors: [{name, hex}], season: [spring/summer/autumn/winter], occasion_tags: [casual/office/date/formal], ai_confidence: 0-100。JSONのみ返してください。',
                },
                { inlineData: { mimeType: ct, data: b64 } },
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
      parsed = m ? JSON.parse(m[0]) : { category: 'other', ai_confidence: 50 }
    }

    return new Response(JSON.stringify({ success: true, analysis: parsed }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
