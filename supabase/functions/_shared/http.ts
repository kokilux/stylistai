import { createClient } from "npm:@supabase/supabase-js@2.120.0"
import { AIServiceError, DEFAULT_GEMINI_MODEL, generationConfig, parseGeminiResponse, providerError } from "./gemini.ts"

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

export function aiFailure(error: unknown, fallback: string, functionName: string): Response {
  if (error instanceof AIServiceError) {
    console.error(functionName, { reason: error.reason, status: error.status })
    return json({ error: error.message }, error.status)
  }
  console.error(functionName, error instanceof Error ? error.message : "unknown error")
  return json({ error: fallback }, 502)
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
  const model = Deno.env.get("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL
  let result: Response
  try {
    result = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: generationConfig() }),
        signal: AbortSignal.timeout(20_000),
      },
    )
  } catch (error) {
    const timeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")
    throw new AIServiceError(
      timeout ? "AIサービスへの接続がタイムアウトしました。再試行してください" :
        "AIサービスに接続できません。時間をおいて再試行してください",
      503, timeout ? "timeout" : "network",
    )
  }
  if (!result.ok) {
    // Log only the status. A provider response can include user content or
    // credentials; never return it to the browser or log its body.
    console.error("Gemini request failed with status", result.status)
    throw providerError(result.status)
  }
  let data: unknown
  try {
    data = await result.json()
  } catch {
    throw new AIServiceError("AIから有効な応答が返りませんでした。再試行してください", 502, "invalid-json")
  }
  return parseGeminiResponse(data)
}
