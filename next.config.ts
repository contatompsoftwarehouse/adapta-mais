import type { NextConfig } from "next";

const nextConfig: NextConfig =
  process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser"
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
      };

export default nextConfig;
