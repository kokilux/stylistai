#!/usr/bin/env node
// One-time upgrade for installations that used the original public bucket.
// Run the dry-run first, back up the project, then --apply BEFORE schema.sql
// switches the bucket to private. Requires the service-role key locally only.
import { randomUUID } from "node:crypto"
import { pathToFileURL } from "node:url"
import { createClient } from "@supabase/supabase-js"

const bucket = "wardrobe-images"
const extensions = new Set(["jpg", "jpeg", "png", "webp"])

export function legacyPath(value, projectUrl) {
  if (!value || typeof value !== "string") return null
  if (!value.includes("://")) return /^[a-zA-Z0-9._/-]+$/.test(value) && !value.includes("..") ? value : null
  try {
    const url = new URL(value)
    const prefix = `/storage/v1/object/public/${bucket}/`
    if (url.origin !== new URL(projectUrl).origin || !url.pathname.startsWith(prefix)) return null
    const path = decodeURIComponent(url.pathname.slice(prefix.length))
    return /^[a-zA-Z0-9._/-]+$/.test(path) && !path.includes("..") ? path : null
  } catch {
    return null
  }
}

async function main() {
  const apply = process.argv.slice(2).includes("--apply")
  if (process.argv.length > 2 && (process.argv.length !== 3 || !apply)) {
    throw new Error("Usage: node scripts/migrate-wardrobe-images.mjs [--apply]")
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY locally")
  const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
  let moved = 0
  let failed = 0
  for (let offset = 0; ; offset += 100) {
    const { data: rows, error } = await admin.from("wardrobe_items")
      .select("id,user_id,image_url,clean_image_url").not("image_url", "is", null)
      .order("id").range(offset, offset + 99)
    if (error) throw error
    if (!rows?.length) break
    for (const row of rows) {
      const oldPath = legacyPath(row.image_url, url)
      if (!oldPath || (oldPath.includes("/") && !oldPath.startsWith(`${row.user_id}/`))) {
        console.error(`SKIP ${row.id}: unknown image origin or owner`)
        failed++
        continue
      }
      const extension = oldPath.split(".").pop()?.toLowerCase()
      if (!extensions.has(extension)) {
        console.error(`SKIP ${row.id}: unsupported image format`)
        failed++
        continue
      }
      const newPath = oldPath.startsWith(`${row.user_id}/`)
        ? oldPath : `${row.user_id}/${randomUUID()}.${extension}`
      if (row.image_url === newPath && (!row.clean_image_url || row.clean_image_url === newPath)) continue
      console.log(`${apply ? "MOVE" : "WOULD MOVE"} ${row.id}: ${oldPath} -> ${newPath}`)
      if (!apply) { moved++; continue }

      let objectMoved = false
      try {
        if (newPath !== oldPath) {
          const { error: moveError } = await admin.storage.from(bucket).move(oldPath, newPath)
          if (moveError) throw moveError
          objectMoved = true
        }
        const updates = { image_url: newPath }
        if (row.clean_image_url === row.image_url) updates.clean_image_url = newPath
        const { data: updated, error: updateError } = await admin.from("wardrobe_items")
          .update(updates).eq("id", row.id).eq("image_url", row.image_url).select("id").single()
        if (updateError || !updated) throw updateError ?? new Error("Row changed during migration")
        moved++
      } catch (error) {
        console.error(`FAILED ${row.id}:`, error instanceof Error ? error.message : error)
        failed++
        if (objectMoved) {
          const { error: rollbackError } = await admin.storage.from(bucket).move(newPath, oldPath)
          if (rollbackError) console.error(`ROLLBACK FAILED ${row.id}:`, rollbackError.message)
        }
      }
    }
    if (rows.length < 100) break
  }
  console.log(`${apply ? "Migrated" : "Would migrate"}: ${moved}; failures/skipped: ${failed}`)
  if (failed) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1 })
}
