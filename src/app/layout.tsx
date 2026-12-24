import type { Metadata } from "next";
import localFont from "next/font/local";
import { ActivityEditorProvider } from "@/components/ActivityEditorProvider";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

const body = localFont({
  src: [
    { path: "./fonts/AtkinsonHyperlegible-Regular.woff2", weight: "400" },
    { path: "./fonts/AtkinsonHyperlegible-Bold.woff2", weight: "700" },
  ],
  variable: "--font-body",
  display: "swap",
});

const display = localFont({
  src: "./fonts/Fraunces-Variable.woff2",
  weight: "100 900",
  adjustFontFallback: "Times New Roman",
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Adapta+", template: "%s | Adapta+" },
  description: "Adaptação de atividades para alunos com necessidades específicas.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${body.variable} ${display.variable}`}>
      <body>
        <ToastProvider>
          <a className="skip-link" href="#conteudo">
            Ir para o conteúdo
          </a>
          <ActivityEditorProvider>
            <Navbar />
            {children}
            <Footer />
          </ActivityEditorProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
