import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // sharp's native module links libvips as a shared library, which file
  // tracing can't see, so Vercel would ship sharp without
  // libvips-cpp.so and fail at runtime. Only image upload converts images.
  // Paths are relative to apps/web; node_modules lives at the monorepo root.
  outputFileTracingIncludes: {
    "/api/image-upload": ["../../node_modules/@img/sharp-libvips-*/lib/**/*"],
  },
  images: {
    remotePatterns: [
      new URL("https://d32xnewsgayu64.cloudfront.net/**"),
      new URL("https://d2uormq82zl5xd.cloudfront.net/**"),
    ],
  },
};

export default nextConfig;
