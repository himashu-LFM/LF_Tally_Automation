import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import BackgroundFX from "@/components/BackgroundFX";
import AuthButton from "@/components/AuthButton";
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
          <div className="relative min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-100">
            <BackgroundFX />

            <header className="sticky top-0 z-30 border-b border-white/10 bg-black/40 px-4 py-3 backdrop-blur-md">
              <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="absolute inset-0 -m-1 rounded-2xl bg-gradient-to-br from-emerald-400/40 via-cyan-400/40 to-sky-500/40 opacity-60 blur-md animate-pulse" />
                    <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/40 ring-2 ring-emerald-300/70">
                      <span className="text-lg font-black tracking-tighter drop-shadow-sm">
                        T
                      </span>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold tracking-tight">
                      Tally Automation
                    </p>
                    <p className="text-xs text-zinc-300/80">
                      Smart invoice review dashboard
                    </p>
                  </div>
                </div>
                <AuthButton />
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

