import { NextResponse } from "next/server"
import type { EmailOtpType } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"

const otpTypes = new Set(["email", "signup", "recovery", "magiclink"])

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const code = params.get("code")
  const tokenHash = params.get("token_hash")
  const type = params.get("type")
  if (code || (tokenHash && type && otpTypes.has(type))) {
    const supabase = await createClient()
    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: type as EmailOtpType })
    if (!error) {
      // Only this fixed route can be requested by a password-recovery email.
      const destination = params.get("next") === "/auth/reset-password"
        ? "/auth/reset-password" : "/wardrobe"
      return NextResponse.redirect(new URL(destination, request.url))
    }
  }
  // Never reflect an arbitrary redirect URL or provider error into the response.
  return NextResponse.redirect(new URL("/auth?error=callback", request.url))
}
