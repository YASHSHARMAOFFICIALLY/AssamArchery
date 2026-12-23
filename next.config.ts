import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Serve photos as they are, so any host (including Cloudflare) works without an image server.
  images: { unoptimized: true },
};

export default nextConfig;
