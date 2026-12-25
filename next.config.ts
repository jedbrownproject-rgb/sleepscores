import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Tesseract spawns a worker thread from its own files, so it must not be bundled.
  serverExternalPackages: ["tesseract.js", "tesseract.js-core"],
  // Fonts read from disk by the image routes must ship with the serverless functions.
  outputFileTracingIncludes: { "/api/**/*": ["./src/assets/fonts/**", "./node_modules/tesseract.js/**", "./node_modules/tesseract.js-core/**"] },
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
