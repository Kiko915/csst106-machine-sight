import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  // Lab 6 follows the lab sheet's YOLOv11; keep the earlier URL working
  async redirects() {
    return [{ source: "/labs/yolov8-object-detection", destination: "/labs/yolov11-object-detection", permanent: true }];
  },
  turbopack: {
    root: process.cwd(),
    // OpenCV.js has Node-only branches that require these; browsers get an empty module
    resolveAlias: {
      fs: { browser: "./lib/empty-module.js" },
      path: { browser: "./lib/empty-module.js" },
      crypto: { browser: "./lib/empty-module.js" },
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-gfm"],
  },
});

export default withMDX(nextConfig);
