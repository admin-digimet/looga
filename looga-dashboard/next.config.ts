import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  turbopack: { root: path.resolve(process.cwd(), "..") },
  // I01.10.04.02: experimental delivery only, never enabled by default.
  ...(process.env.CI === "true" && process.env.LOOGA_INLINE_CSS_EXPERIMENT === "1"
    ? { experimental: { inlineCss: true } }
    : {}),
  /* config options here */
};

export default nextConfig;
