import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Invoice Automation Dashboard",
  description: "Review, approve and manage invoices effortlessly.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>
          <div className="relative min-h-screen bg-[#060606] text-[#f5f5f5]">
            <div className="lf-app-bg" />
            <header className="sticky top-0 z-30 border-b border-yellow-200/20 bg-black/60 px-4 py-3 backdrop-blur-md">
              <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="absolute inset-0 -m-1 rounded-2xl bg-yellow-300/35 opacity-60 blur-md animate-pulse" />
                    <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#111] to-[#222] text-yellow-300 shadow-lg shadow-yellow-500/30 ring-2 ring-yellow-300/60">
                      <span className="text-lg font-black tracking-tighter drop-shadow-sm">
                        T
                      </span>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold tracking-tight text-white">
                      Tally Automation
                    </p>
                    <p className="text-xs text-zinc-300/90">
                      Smart invoice review dashboard
                    </p>
                  </div>
                </div>
              </div>
            </header>

            <main className="relative mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col px-4 pb-8 pt-6 sm:pt-8 lg:pt-10">
              {children}
            </main>
          </div>
        </Providers>
      </body>
    </html>
  );
}

