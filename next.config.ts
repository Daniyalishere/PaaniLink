import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // Stop Next.js from picking up lockfiles and configs in parent folders.
  turbopack: { root: __dirname },
};
export default config;
