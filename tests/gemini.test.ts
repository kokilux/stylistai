import { describe, expect, it } from "vitest"
import { AIServiceError, generationConfig, parseGeminiResponse, providerError } from "@/supabase/functions/_shared/gemini"

describe("Gemini responses and failures", () => {
  it("disables default thinking for 2.5 Flash so image JSON has an output budget", () => {
    expect(generationConfig("gemini-2.5-flash")).toEqual({
      responseMimeType: "application/json", maxOutputTokens: 4096,
      thinkingConfig: { thinkingBudget: 0 },
    })
    expect(generationConfig("gemini-2.5-flash-lite")).toHaveProperty("thinkingConfig.thinkingBudget", 0)
    expect(generationConfig("gemini-2.5-pro")).not.toHaveProperty("thinkingConfig")
    expect(generationConfig("gemini-2.0-flash")).not.toHaveProperty("thinkingConfig")
  })

  it("uses the answer part, not thinking or other non-text parts", () => {
    expect(parseGeminiResponse({ candidates: [{ content: { parts: [
      { thought: true, text: "not JSON, possibly private reasoning" },
      { inlineData: {} },
      { text: "{\"category\":\"tops\"}" },
    ] } }] })).toEqual({ category: "tops" })
  })

  it("reports truncated, blocked, empty and invalid responses without leaking content", () => {
    const failure = (data: unknown) => {
      try { parseGeminiResponse(data) } catch (error) { return error }
      throw new Error("Expected an AIServiceError")
    }
    expect(failure({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [] } }] }))
      .toMatchObject({ reason: "max-tokens", status: 502 })
    expect(failure({ promptFeedback: { blockReason: "SAFETY" } }))
      .toMatchObject({ reason: "blocked", status: 422 })
    expect(failure({ candidates: [{ content: { parts: [{ thought: true, text: "thoughts only" }] } }] }))
      .toMatchObject({ reason: "invalid-response", status: 502 })
    expect(failure({ candidates: [{ content: { parts: [{ text: "private user text, not JSON" }] } }] }))
      .toMatchObject({ reason: "invalid-response", status: 502 })
    expect((failure({ candidates: [] }) as AIServiceError).message).not.toContain("private")
  })

  it("distinguishes provider configuration, quota and temporary errors", () => {
    expect(providerError(403)).toMatchObject({ reason: "provider-configuration", status: 503 })
    expect(providerError(404)).toMatchObject({ reason: "provider-configuration", status: 503 })
    expect(providerError(429)).toMatchObject({ reason: "provider-quota", status: 429 })
    expect(providerError(503)).toMatchObject({ reason: "provider-unavailable", status: 503 })
    expect(providerError(403).message).not.toContain("key")
  })
})
