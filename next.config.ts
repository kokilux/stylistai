import type { NextConfig } from "next"

// Private Storage images use short-lived signed URLs in ordinary <img> tags;
// Next's image optimizer would fetch/cache the bearer URL and needs no remote
// patterns. Do not allowlist public wardrobes or unrelated external hosts.
// A Next.js build in Vercel's Preview environment does not inherit Production
// variables. Fail early rather than reporting a successful deployment whose
// auth and protected routes throw at runtime. Next loads .env.local before
// evaluating this config for local builds.
const missing = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"]
  .filter((name) => !process.env[name])
if (missing.length) {
  throw new Error(`Missing ${missing.join(", ")}. Configure Supabase public credentials for this environment before building.`)
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
}

export default nextConfig
