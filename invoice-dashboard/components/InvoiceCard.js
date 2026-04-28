// // components/InvoiceCard.js
//  "use client";

//  import { motion } from "framer-motion";

//  export default function InvoiceCard({ invoice }) {
//    const statusColor =
//      invoice.status === "Flagged"
//        ? "bg-amber-500/20 text-amber-200 border-amber-400/60"
//        : invoice.status === "Approved"
//        ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60"
//        : "bg-sky-500/15 text-sky-200 border-sky-400/60";

//    return (
//      <motion.div
//        whileHover={{ y: -4, scale: 1.01 }}
//        whileTap={{ scale: 0.98 }}
//        className="group flex h-full flex-col rounded-2xl border border-white/10 bg-gradient-to-b from-slate-900/90 via-slate-900/95 to-slate-950/95 p-4 text-sm text-zinc-100 shadow-xl shadow-black/40 ring-1 ring-emerald-500/5 backdrop-blur-lg"
//      >
//        <div className="mb-3 flex items-start justify-between gap-2">
//          <div className="space-y-1">
//            <h2 className="line-clamp-1 text-sm font-semibold tracking-tight">
//              {invoice.name}
//            </h2>
//            <p className="flex items-center gap-1 text-[0.7rem] text-zinc-400">
//              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
//              Auto-extracted from email attachment
//            </p>
//          </div>

//          {invoice.status && (
//            <span
//              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.65rem] font-medium ${statusColor}`}
//            >
//              <span className="h-1.5 w-1.5 rounded-full bg-current/70" />
//              {invoice.status}
//            </span>
//          )}
//        </div>

//        <div className="mb-3 flex items-center justify-between text-xs text-zinc-300/90">
//          <div className="space-y-0.5">
//            <p className="text-[0.7rem] uppercase tracking-[0.16em] text-zinc-400">
//              Amount
//            </p>
//            <p className="text-xs font-semibold text-emerald-300">
//              {invoice.amount ?? "—"}
//            </p>
//          </div>
//          <div className="space-y-0.5 text-right">
//            <p className="text-[0.7rem] uppercase tracking-[0.16em] text-zinc-400">
//              Due date
//            </p>
//            <p className="text-xs text-zinc-200">
//              {invoice.dueDate ?? "—"}
//            </p>
//          </div>
//        </div>

//        <div className="relative mb-3 overflow-hidden rounded-xl border border-white/10 bg-black/60 shadow-inner shadow-black/40">
//          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/40 opacity-60 group-hover:opacity-40" />
//          <iframe
//            src={invoice.url}
//            className="h-44 w-full border-0 bg-slate-900/80 sm:h-52"
//            title={invoice.name}
//          />
//        </div>

//       <div className="mt-auto flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
//         <div className="flex gap-2 pt-1 sm:pt-0">
//            <button className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-3 py-1.5 text-xs font-semibold text-emerald-950 shadow-sm shadow-emerald-500/40 transition hover:from-emerald-300 hover:to-cyan-300 sm:flex-none sm:px-4">
//              <span>Approve</span>
//            </button>
//            <button className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-red-400/60 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-200 shadow-sm shadow-red-900/40 transition hover:bg-red-500/20 sm:flex-none sm:px-4">
//              <span>Reject</span>
//            </button>
//          </div>
//        </div>
//      </motion.div>
//    );
//  }


// components/InvoiceCard.js
"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import PDFViewerModal from "./PDFViewerModal";

export default function InvoiceCard({ invoice, onDelete, onApprove, onReject, onSecondReminder }) {
  const [isPDFOpen, setIsPDFOpen] = useState(false);
  const [sendToEmail, setSendToEmail] = useState("");
  const hasCustomerEmail = !!invoice?.email;
  const isApproved = invoice.status === "Approved";

  return (
    <>
      <motion.div
        className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-[#1a1a1a]/90 via-[#121212]/95 to-[#090909] p-5 shadow-2xl shadow-black/40 backdrop-blur-xl transition-all hover:border-yellow-300/50"
        whileHover={{ scale: 1.015, y: -4 }}
        onClick={() => setIsPDFOpen(true)}
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-yellow-300/12 blur-3xl transition group-hover:bg-yellow-300/20" />
        <div className="flex justify-between items-start mb-3">
          <h2 className="text-xl font-semibold text-white">
            {invoice.name}
          </h2>
          <span
            className={`px-2 py-1 rounded-full text-xs font-semibold tracking-wide ${
              isApproved
                ? "bg-white/10 text-zinc-100 border border-white/25"
                : "bg-yellow-500/20 text-yellow-200 border border-yellow-500/40"
            }`}
          >
            {invoice.status}
          </span>
        </div>

        <div className="space-y-2 mb-4">
          <div className="flex justify-between text-sm">
            <span className="text-zinc-400">Amount:</span>
            <span className="font-semibold text-yellow-200">{invoice.amount}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-zinc-400">Due Date:</span>
            <span className="text-white font-medium">{invoice.dueDate}</span>
          </div>
          {hasCustomerEmail && (
            <div className="flex justify-between text-sm">
              <span className="text-zinc-400">Email (from Excel):</span>
              <span className="text-yellow-200/90 text-xs truncate max-w-[180px]" title={invoice.email}>{invoice.email}</span>
            </div>
          )}
        </div>

        <div className="relative h-32 bg-black/50 rounded-lg border border-white/10 overflow-hidden group">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (invoice.url) window.open(invoice.url, "_blank", "noopener,noreferrer");
            }}
            className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <div className="flex items-center gap-2 text-yellow-300">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span className="text-sm">Preview PDF (new tab)</span>
            </div>
          </button>
          <div className="p-3 text-xs text-zinc-400">
            <div className="flex items-center gap-2 mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-yellow-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <span>sample.pdf</span>
            </div>
            <div className="space-y-1">
              <div className="lf-skeleton h-2 w-3/4" />
              <div className="lf-skeleton h-2 w-1/2" />
              <div className="lf-skeleton h-2 w-5/6" />
            </div>
          </div>
        </div>

        {!hasCustomerEmail && !isApproved && (
          <div className="mt-3" onClick={(e) => e.stopPropagation()}>
            <label className="block text-xs text-zinc-400 mb-1">Send invoice to (optional)</label>
            <input
              type="email"
              placeholder="customer@example.com"
              value={sendToEmail}
              onChange={(e) => setSendToEmail(e.target.value)}
              className="w-full rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-300/50"
            />
          </div>
        )}
        <div className="flex flex-wrap gap-2 mt-4" onClick={(e) => e.stopPropagation()}>
          {!isApproved && (
            <>
              <button
                type="button"
                className="flex-1 min-w-[80px] bg-yellow-300 hover:bg-yellow-200 text-black px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
                onClick={(e) => { e.stopPropagation(); onApprove?.(invoice, sendToEmail || undefined); }}
              >
                Approve
              </button>
              <button
                type="button"
                className="flex-1 min-w-[80px] bg-white/10 hover:bg-white/15 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors border border-white/20"
                onClick={(e) => { e.stopPropagation(); onReject?.(invoice.id, invoice.name); }}
              >
                Reject
              </button>
            </>
          )}
          {invoice.canSendSecondReminder && (
            <button
              type="button"
              className="flex-1 min-w-[80px] bg-yellow-400/20 hover:bg-yellow-400/30 text-yellow-200 px-4 py-2 rounded-lg text-sm font-medium transition-colors border border-yellow-300/30"
              onClick={(e) => { e.stopPropagation(); onSecondReminder?.(invoice); }}
            >
              Send 2nd Follow-up
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="shrink-0 rounded-lg border border-white/25 bg-white/5 p-2 text-zinc-200 transition hover:bg-white/10"
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              title="Delete"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
            </button>
          )}
        </div>
      </motion.div>

      <PDFViewerModal 
        isOpen={isPDFOpen}
        onClose={() => setIsPDFOpen(false)}
        invoice={invoice}
        onApprove={onApprove}
        onReject={onReject}
      />
    </>
  );
}