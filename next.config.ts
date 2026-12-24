import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (process.env.NODE_ENV === "production") {
      headers.push({
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
          "img-src 'self' data: blob:",
          "connect-src 'self' blob: data:",
          "worker-src 'self' blob:",
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'",
          "object-src 'none'",
        ].join("; "),
      });
    }
    return [{ source: "/:path*", headers }];
  },
  ...(process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser"
    ? {
        webpack(config, { isServer, webpack }) {
          // As rotas devolvem 501 neste modo. Só o cliente precisa dos leitores e exportadores.
          if (isServer) {
            const browserOnly = new Set([
              "./document-browser",
              "@/infrastructure/documents/extract-document",
              "@/infrastructure/documents/exporters/pdf-exporter",
              "@/infrastructure/documents/exporters/docx-exporter",
            ]);
            config.plugins.push(
              new webpack.IgnorePlugin({
                checkResource: (request: string) => browserOnly.has(request),
              }),
            );
          }
          return config;
        },
      }
    : {
        serverExternalPackages: ["@react-pdf/renderer", "unpdf"],
        outputFileTracingIncludes: {
          "/api/export": ["./public/fonts/*"],
        },
      }),
};

export default nextConfig;
