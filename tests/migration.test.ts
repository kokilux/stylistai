import { expect, it } from "vitest"
import { legacyPath } from "@/scripts/migrate-wardrobe-images.mjs"

it("extracts only this project's legacy paths; never migrates foreign or traversal URLs", () => {
  const project = "https://example.supabase.co"
  expect(legacyPath(`${project}/storage/v1/object/public/wardrobe-images/1700000.jpg`, project)).toBe("1700000.jpg")
  expect(legacyPath("11111111-1111-4111-8111-111111111111/a.png", project)).toBe("11111111-1111-4111-8111-111111111111/a.png")
  expect(legacyPath("https://evil.example/storage/v1/object/public/wardrobe-images/a.jpg", project)).toBeNull()
  expect(legacyPath("../private.jpg", project)).toBeNull()
  expect(legacyPath(`${project}/storage/v1/object/public/wardrobe-images/%2e%2e/private.jpg`, project)).toBeNull()
})
