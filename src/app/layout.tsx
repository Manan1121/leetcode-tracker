import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { Providers } from "@/components/shell/providers";
import { Navigation } from "@/components/shell/navigation";
import "./globals.css";

const code = JetBrains_Mono({ subsets: ["latin"], variable: "--font-code" });

export const metadata: Metadata = {
  title: { default: "LeetCode Tracker", template: "%s | LeetCode Tracker" },
  description: "A daily interview-prep plan built from what you've solved and what you're about to forget.",
  icons: {
    icon: [
      { url: "/icon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/icon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1012" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={code.variable} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        <Providers>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">
            Skip to content
          </a>
          <Navigation />
          <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-8 sm:px-6 md:pb-16 md:pt-10">
            {children}
          </main>
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
