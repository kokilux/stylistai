import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "atricent.com",
      },
    ],
  },
  // AI エッジ関数用の最大ボディサイズ (画像アップロード対応)
  serverRuntimeConfig: {
    // 任意
  },
};

export default nextConfig;
