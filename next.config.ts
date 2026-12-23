import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The deploy commands write plain files to out/ for static hosting.
  output: process.env.STATIC_EXPORT ? "export" : undefined,
  // Serve photos as they are, so any host (including Cloudflare) works without an image server.
  images: { unoptimized: true },
};

export default nextConfig;
