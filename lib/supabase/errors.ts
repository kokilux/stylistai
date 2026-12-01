// PostgREST rejects with a plain object, not necessarily an Error instance.
// Do not expose SQL details to the browser, but retain a safe code so a
// permission failure is distinguishable from a network or parsing failure.
export function errorMessage(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = error.code
    if (code === "42501") return "データへのアクセス権がありません。管理者に連絡してください"
    if (typeof code === "string" && /^[A-Z0-9]{5,12}$/.test(code)) {
      return `${fallback}（エラーコード: ${code}）`
    }
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}
