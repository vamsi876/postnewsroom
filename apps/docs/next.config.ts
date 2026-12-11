import type { NextConfig } from "next";

const base = process.env.DOCS_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  env: { NEXT_PUBLIC_BASE_PATH: base },
  ...(base ? { basePath: base } : {}),
};

export default nextConfig;
