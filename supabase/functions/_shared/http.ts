import { createClient } from "npm:@supabase/supabase-js@2.120.0"
import { parseGeminiJson } from "./validation.ts"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  })
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: corsHeaders })
}

export async function authenticatedClient(req: Request) {
  const authorization = req.headers.get("Authorization")
  if (!authorization?.startsWith("Bearer ")) return null
  const url = Deno.env.get("SUPABASE_URL")
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
  if (!url || !anonKey) throw new Error("Supabase is not configured")

  // Use the caller's JWT, never the service role. RLS applies to all queries.
  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: { user }, error } = await supabase.auth.getUser(authorization.slice(7))
  if (error || !user) return null
  return { supabase, user }
}

export async function generateJson(parts: unknown[]): Promise<unknown> {
  const key = Deno.env.get("GEMINI_API_KEY")
  if (!key) throw new Error("GEMINI_API_KEY not configured")
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash"
  const result = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 2048 },
      }),
      signal: AbortSignal.timeout(20_000),
    },
  )
  if (!result.ok) {
    console.error("Gemini request failed with status", result.status)
    throw new Error("AI request failed")
  }
  const data = await result.json()
  return parseGeminiJson(data.candidates?.[0]?.content?.parts?.[0]?.text)
}
