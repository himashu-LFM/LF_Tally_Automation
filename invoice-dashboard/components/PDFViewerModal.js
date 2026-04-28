// components/PDFViewerModal.js
"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";

export default function PDFViewerModal({ isOpen, onClose, invoice, onApprove, onReject }) {
  const [scale, setScale] = useState(1);
  const [sendToEmail, setSendToEmail] = useState("");
  const [isPdfLoading, setIsPdfLoading] = useState(true);
  const hasCustomerEmail = !!invoice?.email;
  // Reset optional email when modal opens/closes or invoice changes
  useEffect(() => {
    if (!isOpen) {
      setSendToEmail("");
      setIsPdfLoading(true);
    }
  }, [isOpen, invoice?.id]);

  // Prevent scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="relative w-full max-w-6xl h-[90vh] bg-[#0f0f0f] rounded-2xl border border-white/15 shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/85 to-transparent">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-yellow-300">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <span className="text-sm font-medium">{invoice.name}</span>
              </div>
              <span className="text-xs text-zinc-400">•</span>
              <span className="text-xs text-zinc-400">{invoice.amount}</span>
              {hasCustomerEmail && (
                <>
                  <span className="text-xs text-zinc-400">•</span>
                  <span className="text-xs text-yellow-200/90 truncate max-w-[200px]" title={invoice.email}>Email: {invoice.email}</span>
                </>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              {/* Zoom controls */}
              <button
                onClick={() => setScale(s => Math.max(0.5, s - 0.1))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
              </button>
              <span className="text-xs text-zinc-400 w-12 text-center">
                {Math.round(scale * 100)}%
              </span>
              <button
                onClick={() => setScale(s => Math.min(2, s + 0.1))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="11" y1="8" x2="11" y2="14" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
              </button>
              
              <div className="w-px h-6 bg-white/10 mx-2" />
              
              {/* Download button */}
              <a
                href={invoice.url}
                download
                className="p-2 rounded-lg bg-yellow-300/20 hover:bg-yellow-300/30 text-yellow-200 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </a>
              
              {/* Close button */}
              <button
                onClick={onClose}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          {/* PDF Viewer */}
          <div className="w-full h-full overflow-auto pt-16">
            {isPdfLoading && (
              <div className="absolute inset-0 z-[5] flex items-center justify-center bg-black/45 backdrop-blur-sm">
                <div className="flex items-center gap-3 rounded-full border border-yellow-300/40 bg-black/65 px-5 py-2 text-sm text-yellow-100">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-yellow-300 border-t-transparent" />
                  Loading invoice preview...
                </div>
              </div>
            )}
            <div 
              className="min-h-full flex items-start justify-center p-4 transition-transform"
              style={{ transform: `scale(${scale})` }}
            >
              <iframe
                src={`${invoice.url}#view=FitH`}
                className="w-full h-[calc(90vh-100px)] rounded-lg border border-white/10 shadow-2xl"
                title={invoice.name}
                onLoad={() => setIsPdfLoading(false)}
              />
            </div>
          </div>

          {/* Footer with action buttons — only for non-approved invoices */}
          {invoice?.status !== "Approved" && (
            <div className="absolute bottom-0 left-0 right-0 z-10 flex flex-col items-center gap-3 p-4 bg-gradient-to-t from-black/85 to-transparent">
              {!hasCustomerEmail && (
                <div className="w-full max-w-md flex flex-col gap-1.5">
                  <label className="text-xs text-zinc-400">Send invoice to (optional)</label>
                  <input
                    type="email"
                    placeholder="customer@example.com"
                    value={sendToEmail}
                    onChange={(e) => setSendToEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white placeholder-zinc-500 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-300/40"
                  />
                </div>
              )}
              <div className="flex justify-center gap-4">
                <button 
                  className="px-6 py-2.5 bg-yellow-300 hover:bg-yellow-200 text-black rounded-lg font-semibold text-sm transition-colors shadow-lg shadow-yellow-500/30"
                  onClick={() => {
                    onApprove?.(invoice, sendToEmail || undefined);
                    onClose();
                  }}
                >
                  Approve Invoice
                </button>
                <button 
                  className="px-6 py-2.5 bg-white/10 hover:bg-white/15 text-white rounded-lg font-medium text-sm transition-colors shadow-lg shadow-black/30 border border-white/20"
                  onClick={() => {
                    onReject?.(invoice);
                    onClose();
                  }}
                >
                  Reject Invoice
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}