import type { NextConfig } from "next"

// Private Storage images use short-lived signed URLs in ordinary <img> tags;
// Next's image optimizer would fetch/cache the bearer URL and needs no remote
// patterns. Do not allowlist public wardrobes or unrelated external hosts.
const nextConfig: NextConfig = {
  reactStrictMode: true,
}

export default nextConfig
