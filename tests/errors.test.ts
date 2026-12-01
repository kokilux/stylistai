import { expect, it } from "vitest"
import { errorMessage } from "@/lib/supabase/errors"

it("keeps plain PostgREST permission errors actionable without leaking SQL details", () => {
  expect(errorMessage({ code: "42501", message: "permission denied for table wardrobe_items" }, "データの取得に失敗しました"))
    .toBe("データへのアクセス権がありません。管理者に連絡してください")
  expect(errorMessage({ code: "PGRST116", message: "sensitive query details" }, "データの取得に失敗しました"))
    .toBe("データの取得に失敗しました（エラーコード: PGRST116）")
  expect(errorMessage(new Error("AIサービスの利用枠に達しました"), "解析失敗"))
    .toBe("AIサービスの利用枠に達しました")
  expect(errorMessage(null, "取得失敗")).toBe("取得失敗")
})
