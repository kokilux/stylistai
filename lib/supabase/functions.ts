import { createClient } from "@/lib/supabase/client"

export async function invokeFunction(
  functionName: string,
  body: Record<string, unknown>
) {
  const supabase = createClient()
  const { data, error } = await supabase.functions.invoke(functionName, { body })
  if (error) throw error
  return data
}
