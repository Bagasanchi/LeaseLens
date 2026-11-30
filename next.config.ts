import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() { return [{ source: "/checker/:path*", destination: "/me", permanent: false }]; },
  reactStrictMode: true,
  images: {
    domains: [],
  },
};

export default nextConfig;