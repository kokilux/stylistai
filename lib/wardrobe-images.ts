import type { SupabaseClient } from "@supabase/supabase-js"

export const WARDROBE_BUCKET = "wardrobe-images"
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

// New rows contain a bucket-relative path. Older installations stored a public
// URL; recognise only URLs from *our own* Supabase bucket, never arbitrary URLs.
export function storagePath(value: string | null, supabaseUrl: string): string | null {
  if (!value) return null
  if (/^[a-z]+:/i.test(value) && !value.startsWith("https://")) return null
  let path = value
  if (value.startsWith("https://")) {
    try {
      const url = new URL(value)
      if (url.origin !== new URL(supabaseUrl).origin) return null
      const prefix = `/storage/v1/object/public/${WARDROBE_BUCKET}/`
      if (!url.pathname.startsWith(prefix)) return null
      path = decodeURIComponent(url.pathname.slice(prefix.length))
    } catch {
      return null
    }
  }
  if (!path || path.startsWith("/") || path.includes("..") || path.includes("\\") || path.includes("?")) {
    return null
  }
  return path
}

// Signed URLs are short-lived and never persisted in the database.
export async function signedImageUrls(
  supabase: SupabaseClient,
  values: (string | null)[],
  userId: string,
  supabaseUrl: string
): Promise<Record<string, string>> {
  const paths = [...new Set(values.map((value) => storagePath(value, supabaseUrl)))]
    .filter((path): path is string => path !== null && path.startsWith(`${userId}/`))
  const urls: Record<string, string> = {}

  for (let index = 0; index < paths.length; index += 100) {
    const { data, error } = await supabase.storage
      .from(WARDROBE_BUCKET)
      .createSignedUrls(paths.slice(index, index + 100), 60 * 60)
    if (error) throw error
    for (const entry of data ?? []) {
      if (entry.signedUrl && entry.path) urls[entry.path] = entry.signedUrl
    }
  }
  return urls
}
