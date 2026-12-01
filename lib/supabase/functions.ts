import { FunctionsHttpError } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/client"

export async function invokeFunction<T>(functionName: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await createClient().functions.invoke(functionName, { body })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const response = error.context as Response
      const result: unknown = await response.json().catch(() => null)
      if (result && typeof result === "object" && "error" in result && typeof result.error === "string") {
        throw new Error(result.error)
      }
    }
    throw error
  }
  if (data && typeof data === "object" && "error" in data && typeof data.error === "string") {
    throw new Error(data.error)
  }
  return data as T
}
