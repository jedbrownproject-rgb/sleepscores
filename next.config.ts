import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Fonts read from disk by the image routes must ship with the serverless functions.
  outputFileTracingIncludes: { "/api/**/*": ["./src/assets/fonts/**"] },
  /* config options here */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
