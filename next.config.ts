import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Server-only external packages
  serverExternalPackages: ["@node-rs/argon2", "mongoose", "bcryptjs"]
};

export default nextConfig;
