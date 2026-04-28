"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import PDFViewerModal from "./PDFViewerModal";

export default function InvoiceListRow({
  invoice,
  onApprove,
  onReject,
  onDelete,
  onSecondReminder,
}) {
  const [isPDFOpen, setIsPDFOpen] = useState(false);
  const [sendToEmail, setSendToEmail] = useState("");
  const hasCustomerEmail = !!invoice?.email;
  const isApproved = invoice.status === "Approved";

  return (
    <>
      <motion.div
        layout
        className="flex flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-[#121212]/75 px-4 py-3 backdrop-blur-md transition hover:border-yellow-300/40 sm:flex-nowrap"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-white">{invoice.name}</p>
          <p className="text-xs text-zinc-400">
            {invoice.amount} · Due {invoice.dueDate}
            {hasCustomerEmail && (
              <span className="ml-2 text-yellow-200/80" title={invoice.email}>· {invoice.email}</span>
            )}
          </p>
        </div>
        {!hasCustomerEmail && !isApproved && (
          <div className="w-full sm:w-48 shrink-0" onClick={(e) => e.stopPropagation()}>
            <input
              type="email"
              placeholder="Send to email (optional)"
              value={sendToEmail}
              onChange={(e) => setSendToEmail(e.target.value)}
              className="w-full rounded-lg border border-white/20 bg-white/5 px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-300/50"
            />
          </div>
        )}
        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${
            isApproved
              ? "border-white/30 bg-white/10 text-zinc-100"
              : "border-yellow-500/50 bg-yellow-500/20 text-yellow-200"
          }`}
        >
          {invoice.status}
        </span>
        <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => {
              if (invoice.url) window.open(invoice.url, "_blank", "noopener,noreferrer");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-yellow-300/50 hover:bg-yellow-300/10 hover:text-yellow-200"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Preview PDF
          </button>
          {!isApproved && (
            <>
              <button
                type="button"
                onClick={() => onApprove(invoice, sendToEmail || undefined)}
                className="rounded-lg bg-yellow-300 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-yellow-200"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => onReject(invoice.id, invoice.name)}
                className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/15"
              >
                Reject
              </button>
            </>
          )}
          {invoice.canSendSecondReminder && (
            <button
              type="button"
              onClick={() => onSecondReminder?.()}
              className="rounded-lg border border-yellow-400/40 bg-yellow-400/20 px-3 py-1.5 text-xs font-medium text-yellow-100 transition hover:bg-yellow-400/30"
            >
              Send 2nd Follow-up
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            title="Delete"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              <line x1="10" y1="11" x2="10" y2="17" />
              <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
          </button>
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
