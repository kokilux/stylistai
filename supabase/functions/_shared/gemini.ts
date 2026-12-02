import { parseGeminiJson } from "./validation.ts"

// 2.5 Flash is deprecated and access for new keys is limited. Google's
// recommended replacement supports image input and JSON output.
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

// Do not expose the provider's response body (which may contain request details)
// or API credentials to the browser. Safe reason codes/statuses are logged by
// the calling Function; localized messages tell users what action to take.
export class AIServiceError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly reason: string,
  ) {
    super(message)
    this.name = "AIServiceError"
  }
}

export function generationConfig() {
  // Gemini 3.5 Flash-Lite defaults to MINIMAL thinking. Do not send the 2.5
  // thinkingBudget: 0 setting: it is not portable when a deprecated model is
  // transparently routed to a 3.x model. Leave any custom model's default
  // thinking level intact rather than guessing which levels it supports.
  return { responseMimeType: "application/json", maxOutputTokens: 4096 }
}

export function providerError(status: number): AIServiceError {
  if (status === 429) {
    return new AIServiceError("AIサービスの利用枠に達しました。時間をおいて再試行してください", 429, "provider-quota")
  }
  if (status >= 400 && status < 500 && status !== 408) {
    // HTTP status alone is safe to share and distinguishes bad request (400),
    // invalid/restricted key (401/403), and unavailable model (404).
    return new AIServiceError(`AIサービスの設定に問題があります（提供元 HTTP ${status}）。管理者に連絡してください`, 503, "provider-configuration")
  }
  return new AIServiceError("AIサービスが一時的に利用できません。時間をおいて再試行してください", 503, "provider-unavailable")
}

export function parseGeminiResponse(value: unknown): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new AIServiceError("AIから有効な応答が返りませんでした。再試行してください", 502, "invalid-response")
  }
  const response = value as Record<string, unknown>
  const candidates = response.candidates
  const candidate = Array.isArray(candidates) ? candidates[0] as Record<string, unknown> | undefined : undefined
  const finishReason = candidate?.finishReason
  if (finishReason === "MAX_TOKENS") {
    throw new AIServiceError("AIの応答が途中で途切れました。再試行してください", 502, "max-tokens")
  }
  const promptBlocked = response.promptFeedback && typeof response.promptFeedback === "object" &&
    "blockReason" in response.promptFeedback
  if (promptBlocked || ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"].includes(String(finishReason))) {
    throw new AIServiceError("AIがこの内容を処理できませんでした。別の内容をお試しください", 422, "blocked")
  }
  const content = candidate?.content
  const parts = content && typeof content === "object" && !Array.isArray(content)
    ? (content as Record<string, unknown>).parts : undefined
  // A thinking-capable model can return non-text parts before the JSON. Never
  // parse a thought as the answer, and reject missing/truncated content.
  const text = Array.isArray(parts) ? parts.find((part): part is { text: string } =>
    typeof part === "object" && part !== null && !Array.isArray(part) &&
    !part.thought && typeof part.text === "string" && !!part.text.trim()
  )?.text : undefined
  try {
    return parseGeminiJson(text)
  } catch {
    throw new AIServiceError("AIから有効な応答が返りませんでした。再試行してください", 502, "invalid-response")
  }
}
