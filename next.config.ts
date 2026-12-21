import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page reads the "who's recording" cookie and live data, so pages are
  // rendered per request; Cache Components is left off to keep that simple.
  serverExternalPackages: ["exceljs", "jspdf", "jspdf-autotable"],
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
