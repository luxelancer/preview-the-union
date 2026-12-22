import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    // The page measures the album photographs.
    "/": ["./public/images/*"],
    "/share": [
      "./public/images/*",
      "./node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff",
    ],
  },
  poweredByHeader: false,
  images: {
    qualities: [75, 85],
    deviceSizes: [384, 480, 640, 750, 828, 1080, 1200, 1440, 1800, 2160],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default config;
