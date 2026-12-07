import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() { return [{ source: "/checker/:path*", destination: "/me", permanent: false }]; },
  reactStrictMode: true,
  // proxy.ts covers /api; its 10 MB default would truncate the 20 MiB local upload limit (lib/intake.ts).
  experimental: { proxyClientMaxBodySize: "21mb" },
  images: {
    domains: [],
  },
};

export default nextConfig;