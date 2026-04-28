"use client";

import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
      <div className="home-flicker-bg" />
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="space-y-4">
          <h1 className="bg-gradient-to-r from-white via-zinc-100 to-yellow-300 bg-clip-text text-4xl font-semibold tracking-tight text-transparent sm:text-5xl">
            Tally Automation
          </h1>
          <p className="text-lg leading-relaxed text-zinc-200 sm:text-xl">
            Automate invoice processing and sync seamlessly with Tally. Review,
            approve or reject invoices from a single dashboard— No manual data
            entry, fewer errors and faster workflows.
          </p>
        </div>

        <div className="rounded-2xl border border-white/15 bg-black/35 p-6 text-left backdrop-blur-sm">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-yellow-300">
            What you can do
          </h2>
          <ul className="space-y-2 text-sm text-zinc-200">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-yellow-300" />
              View, search and filter invoices by Customer, Date or Amount
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-yellow-300" />
              Preview PDFs and approve or reject with one click
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-yellow-300" />
              Keep everything in sync with your Tally backend
            </li>
          </ul>
        </div>
      </div>

      <button
        onClick={() => router.push("/dashboard")}
        className="home-open-btn"
      >
        OPEN
      </button>
    </div>
  );
}
