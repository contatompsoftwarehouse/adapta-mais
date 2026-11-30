import type { NextConfig } from "next";

const nextConfig: NextConfig =
  process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser"
    ? {}
    : {
        serverExternalPackages: ["@react-pdf/renderer", "unpdf"],
        outputFileTracingIncludes: {
          "/api/export": ["./public/fonts/*"],
        },
      };

export default nextConfig;
