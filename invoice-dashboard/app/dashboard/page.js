// app/dashboard/page.js (or wherever your Dashboard component is)
 "use client";

import { motion } from "framer-motion";
import InvoiceCard from "@/components/InvoiceCard";
import InvoiceListRow from "@/components/InvoiceListRow";
import PDFViewerModal from "@/components/PDFViewerModal";
import { useEffect, useMemo, useState } from "react";

const DELETED_STORAGE_KEY = "tallyflow_deleted_invoices";
const REJECTED_STORAGE_KEY = "tallyflow_rejected_invoices";
const PERMA_DELETED_STORAGE_KEY = "tallyflow_perma_deleted_invoices";
const APPROVED_STORAGE_KEY = "tallyflow_approved_invoices";

function InvoiceSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-white/10 bg-white/5 px-4 py-4 backdrop-blur-md"
        >
          <div className="lf-skeleton mb-2 h-3 w-1/3" />
          <div className="lf-skeleton mb-3 h-2.5 w-2/3" />
          <div className="flex gap-2">
            <div className="lf-skeleton h-8 w-24" />
            <div className="lf-skeleton h-8 w-24" />
            <div className="lf-skeleton h-8 w-10" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
 const [filter, setFilter] = useState("All");
 const [query, setQuery] = useState("");
 const [sortBy, setSortBy] = useState("Customer");
 const [viewMode, setViewMode] = useState("list"); // default to list view
 const [invoices, setInvoices] = useState([]);
 const [deletedInvoices, setDeletedInvoices] = useState([]);
 const [rejectedInvoices, setRejectedInvoices] = useState([]);
 const [deletedIds, setDeletedIds] = useState([]);
 const [rejectedIds, setRejectedIds] = useState([]);
 const [permaDeletedIds, setPermaDeletedIds] = useState([]);
 const [approvedIds, setApprovedIds] = useState([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState(null);
 const [isBinOpen, setIsBinOpen] = useState(false);
 const [isRejectedOpen, setIsRejectedOpen] = useState(false);
 const [previewRejected, setPreviewRejected] = useState(null);
 const [toast, setToast] = useState(null); // { message, type }
 const [approvingId, setApprovingId] = useState(null); // id of invoice being approved (email sending)

 const persistDeletedIds = (ids) => {
   setDeletedIds(ids);
   if (typeof window !== "undefined") {
     window.localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(ids));
   }
 };

 const persistRejectedIds = (ids) => {
   setRejectedIds(ids);
   if (typeof window !== "undefined") {
     window.localStorage.setItem(REJECTED_STORAGE_KEY, JSON.stringify(ids));
   }
 };

 const persistPermaDeletedIds = (ids) => {
   setPermaDeletedIds(ids);
   if (typeof window !== "undefined") {
     window.localStorage.setItem(
       PERMA_DELETED_STORAGE_KEY,
       JSON.stringify(ids),
     );
   }
 };

 const persistApprovedIds = (ids) => {
   setApprovedIds(ids);
   if (typeof window !== "undefined") {
     window.localStorage.setItem(APPROVED_STORAGE_KEY, JSON.stringify(ids));
   }
 };

 const showToast = (message, type = "info") => {
   setToast({ message, type });
 };

 const handleSecondReminder = async (invoice) => {
   const email = invoice?.email;
   const displayName = invoice?.name || invoice?.customer || "Customer";

   if (!email) {
     showToast("No customer email available for second follow-up.", "info");
     return;
   }

   try {
     const res = await fetch("/api/send-second-overdue-reminder", {
       method: "POST",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify({
         to: email,
         customerName: displayName,
         amount: invoice.amount,
         dueDate: invoice.rawDueDate,
       }),
     });
     const data = await res.json();
     if (!res.ok || !data.success) {
       showToast(data?.error || "Second follow-up failed.", "info");
     } else {
       showToast(`Second follow-up email sent to ${email}.`, "success");
     }
   } catch (e) {
     showToast("Could not send second follow-up email.", "info");
   }
 };

 const handleDelete = (id, name) => {
   setInvoices((prev) => {
     const remaining = [];
     const removed = [];
     for (const inv of prev) {
       if (inv.id === id) {
         removed.push(inv);
       } else {
         remaining.push(inv);
       }
     }
     if (removed.length) {
      setDeletedInvoices((prevDel) => {
        const existing = new Set(prevDel.map((d) => d.id));
        const toAdd = removed.filter((r) => !existing.has(r.id));
        return [...toAdd, ...prevDel];
      });
       const nextIds = [...new Set([...deletedIds, id])];
       persistDeletedIds(nextIds);
     }
     return remaining;
   });
   if (name) {
     showToast(`${name} invoice sent to Recycle Bin.`, "info");
   }
 };

 const handleApprove = async (invoice, overrideEmail) => {
   const id = invoice?.id;
   const displayName = invoice?.name || invoice?.customer || "Invoice";
   const email = overrideEmail?.trim() || invoice?.email;

   setApprovingId(id);

   try {
     if (email) {
       try {
         const res = await fetch("/api/send-invoice-email", {
           method: "POST",
           headers: { "Content-Type": "application/json" },
           body: JSON.stringify({
             to: email,
             customerName: displayName,
             pdfPath: invoice.pdfPath || invoice.url,
             amount: invoice.amount,
             dueDate: invoice.dueDate,
           }),
         });
         const data = await res.json();
         if (!res.ok || !data.success) {
           showToast(data?.error || "Email failed. Invoice still approved.", "info");
         } else {
           showToast(`${displayName} approved and invoice email sent to ${email}.`, "success");
         }
       } catch (e) {
         showToast("Could not send email. Invoice marked approved.", "info");
       }
     } else {
       showToast(
         `${displayName} approved. No email sent — enter an email in "Send to" below or add an "email address" column to your Excel and re-run the pipeline.`,
         "success"
       );
     }

     setInvoices((prev) =>
       prev.map((inv) =>
         inv.id === id ? { ...inv, status: "Approved" } : inv,
       ),
     );
     const nextApproved = [...new Set([...approvedIds, id])];
     persistApprovedIds(nextApproved);
   } finally {
     setApprovingId(null);
   }
 };

 const handleReject = (id, name) => {
   setInvoices((prev) => {
     const remaining = [];
     const moved = [];
     for (const inv of prev) {
       if (inv.id === id) {
         moved.push({ ...inv, status: "Rejected" });
       } else {
         remaining.push(inv);
       }
     }
     if (moved.length) {
       setRejectedInvoices((prevRej) => {
         const existing = new Set(prevRej.map((r) => r.id));
         const toAdd = moved.filter((m) => !existing.has(m.id));
        const updated = [...toAdd, ...prevRej];
        const nextIds = [
          ...new Set([...rejectedIds, ...updated.map((r) => r.id)]),
        ];
        persistRejectedIds(nextIds);
        return updated;
       });
     }
     return remaining;
   });
   if (name) {
    showToast(`${name} invoice has been rejected.`, "info");
   }
 };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/invoices/invoices_index.json", {
          cache: "no-store",
        });
        if (res.status === 404) {
          // No invoices yet – treat as empty queue, not an error
          if (!cancelled) {
            setInvoices([]);
          }
          return;
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (!cancelled) {
          let storedDeleted = [];
          let storedRejected = [];
          let storedPerma = [];
          let storedApproved = [];
          if (typeof window !== "undefined") {
            try {
              const rawDel = window.localStorage.getItem(DELETED_STORAGE_KEY);
              storedDeleted = rawDel ? JSON.parse(rawDel) : [];
            } catch {
              storedDeleted = [];
            }
            try {
              const rawRej = window.localStorage.getItem(REJECTED_STORAGE_KEY);
              storedRejected = rawRej ? JSON.parse(rawRej) : [];
            } catch {
              storedRejected = [];
            }
            try {
              const rawPerma = window.localStorage.getItem(
                PERMA_DELETED_STORAGE_KEY,
              );
              storedPerma = rawPerma ? JSON.parse(rawPerma) : [];
            } catch {
              storedPerma = [];
            }
            try {
              const rawApproved = window.localStorage.getItem(APPROVED_STORAGE_KEY);
              storedApproved = rawApproved ? JSON.parse(rawApproved) : [];
            } catch {
              storedApproved = [];
            }
          }
          const deletedSet = new Set(storedDeleted);
          const rejectedSet = new Set(storedRejected);
          const permaSet = new Set(storedPerma);
          const approvedSet = new Set(storedApproved);

          const mapped = (Array.isArray(data) ? data : []).map((inv, idx) => {
            const baseName = inv.customer || `Invoice ${idx + 1}`;
            const fileName = `${baseName}.pdf`.replace(/\s+/g, "_");
            const url =
              inv.pdfPath || `/invoices/${encodeURIComponent(fileName)}`;
            const id = inv.id ?? `inv-${idx}-${baseName}-${url}`;
            const status = approvedSet.has(id) ? "Approved" : (inv.status || "Pending");

            const rawDue = inv.dueDate || null;
            let daysPastDue = 0;
            if (rawDue) {
              const d = new Date(rawDue);
              if (!Number.isNaN(d.getTime())) {
                const today = new Date();
                d.setHours(0, 0, 0, 0);
                today.setHours(0, 0, 0, 0);
                daysPastDue = Math.floor(
                  (today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24),
                );
              }
            }

            return {
              id,
              name: baseName,
              url,
              pdfPath: inv.pdfPath || url,
              status,
              amount: `₹${Number(inv.amount || 0).toLocaleString("en-IN", {
                maximumFractionDigits: 2,
              })}`,
              dueDate: inv.dueDate
                ? new Date(inv.dueDate).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "N/A",
              rawDueDate: rawDue,
              email: inv.email || null,
              daysPastDue,
              canSendSecondReminder:
                !!inv.email && status !== "Rejected" && daysPastDue >= 7,
            };
          });
          const afterPerma = mapped.filter((inv) => !permaSet.has(inv.id));
          const afterDeleted = afterPerma.filter((inv) => !deletedSet.has(inv.id));
          const deleted = afterPerma.filter((inv) => deletedSet.has(inv.id));

          const initialRejected = afterDeleted.filter(
            (inv) => rejectedSet.has(inv.id) || inv.status === "Rejected",
          );
          const rejectedIdSet = new Set(initialRejected.map((inv) => inv.id));
          const queue = afterDeleted.filter((inv) => !rejectedIdSet.has(inv.id));

          setInvoices(queue);
          setDeletedInvoices(deleted);
          setRejectedInvoices(initialRejected);
          setDeletedIds(storedDeleted);
          setRejectedIds([...rejectedIdSet]);
          setPermaDeletedIds(storedPerma);
          setApprovedIds(storedApproved);
        }
      } catch (e) {
        console.error("Failed to load invoices_index.json", e);
        if (!cancelled) {
          setError("Could not load invoices from backend.");
          setInvoices([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Trigger follow-up emails for any overdue invoices (once per invoice),
  // handled server-side by checking due dates and reminderSent flag.
  useEffect(() => {
    async function triggerOverdueReminders() {
      try {
        const res = await fetch("/api/send-overdue-reminders", { method: "POST" });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.sent > 0) {
          showToast(`Sent ${data.sent} overdue follow-up email(s).`, "success");
        }
      } catch {
        // Ignore failures; the dashboard should still function normally.
      }
    }
    triggerOverdueReminders();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

   const filteredInvoices = useMemo(() => {
     const base = invoices.filter((invoice) => {
       const matchesFilter =
         filter === "All" ? true : invoice.status === filter;

       const lowerQuery = query.toLowerCase().trim();
       if (!lowerQuery) return matchesFilter;

       const inName = invoice.name.toLowerCase().includes(lowerQuery);
       const inAmount =
         typeof invoice.amount === "string" &&
         invoice.amount.toLowerCase().includes(lowerQuery);
       const inStatus =
         typeof invoice.status === "string" &&
         invoice.status.toLowerCase().includes(lowerQuery);

       return matchesFilter && (inName || inAmount || inStatus);
     });

     const sorted = [...base];
     sorted.sort((a, b) => {
       if (sortBy === "Amount") {
         const numA = parseFloat(String(a.amount).replace(/[^\d.-]/g, "")) || 0;
         const numB = parseFloat(String(b.amount).replace(/[^\d.-]/g, "")) || 0;
         return numB - numA; // high to low
       }
       if (sortBy === "Date") {
         const tA = a.rawDueDate ? new Date(a.rawDueDate).getTime() : 0;
         const tB = b.rawDueDate ? new Date(b.rawDueDate).getTime() : 0;
         return tB - tA; // newest first
       }
       if (sortBy === "Customer") {
         return String(a.name || "").localeCompare(String(b.name || ""));
       }
       return 0;
     });

     return sorted;
   }, [filter, query, sortBy, invoices]);

   return (
     <div className="flex flex-1 flex-col gap-8">
       {approvingId && (
        <div className="fixed left-0 right-0 top-0 z-50 flex items-center justify-center gap-2 border-b border-yellow-300/40 bg-black/90 py-2.5 text-sm font-medium text-yellow-100 shadow-lg backdrop-blur-md">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-yellow-300 border-t-transparent" />
           Approving…
         </div>
       )}
       <motion.div
         initial={{ opacity: 0, y: -20 }}
         animate={{ opacity: 1, y: 0 }}
         transition={{ duration: 0.5 }}
         className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
       >
         <div className="space-y-2">
            <p className="inline-flex items-center gap-2 rounded-full border border-yellow-300/35 bg-yellow-300/10 px-3 py-1 text-xs font-medium text-yellow-200 shadow-sm shadow-yellow-500/20">
              <span className="h-1.5 w-1.5 rounded-full bg-yellow-300" />
             Live • Synced with Tally
           </p>
           <h1 className="bg-gradient-to-r from-white via-zinc-100 to-yellow-300 bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
             Invoice Review Dashboard
           </h1>
           <p className="max-w-xl text-sm text-zinc-300/90">
             Quickly review, approve or reject incoming invoices. All actions are
             synced with your Tally automation backend.
           </p>
         </div>

         <div className="flex w-full flex-col gap-3 rounded-2xl border border-white/15 bg-black/35 p-3 text-sm shadow-lg shadow-black/40 backdrop-blur-md sm:w-auto sm:flex-row sm:items-center sm:gap-4 sm:px-4">
           <div className="flex flex-1 items-center justify-between gap-4 sm:flex-none sm:flex-col sm:items-start">
             <span className="text-xs uppercase tracking-[0.18em] text-zinc-300/80">
               Current Queue
             </span>
             <div className="flex items-baseline gap-1 text-2xl font-semibold text-yellow-200">
               <span>{invoices.length}</span>
               <span className="text-xs font-normal text-zinc-300/80">
                 invoices
               </span>
             </div>
           </div>

           <div className="flex flex-1 items-center justify-between gap-4 sm:flex-none sm:flex-col sm:items-start">
             <span className="text-xs uppercase tracking-[0.18em] text-zinc-300/80">
               Approved invoices
             </span>
             <div className="flex items-baseline gap-1 text-yellow-200">
               <span className="text-lg font-medium">
                 {invoices.filter((i) => i.status === "Approved").length}
               </span>
               <span className="text-xs text-zinc-300/80">in total</span>
             </div>
           </div>
         </div>
       </motion.div>

       <motion.section
         initial={{ opacity: 0, y: 10 }}
         animate={{ opacity: 1, y: 0 }}
         transition={{ delay: 0.15, duration: 0.4 }}
        className="space-y-4 rounded-2xl border border-white/15 bg-black/40 p-4 shadow-xl shadow-black/45 backdrop-blur-xl sm:p-6"
       >
         <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {["All", "Pending", "Approved"].map((label) => {
             const isActive = filter === label;
             const baseClasses =
               "rounded-full px-3 py-1.5 text-xs font-medium transition";
             return (
               <button
                 key={label}
                 type="button"
                 onClick={() => setFilter(label)}
                 className={`${baseClasses} ${
                   isActive
                    ? "bg-yellow-300 text-black shadow-sm shadow-yellow-500/50"
                    : "border border-white/15 bg-white/5 text-zinc-200 hover:border-yellow-300/60 hover:text-yellow-100"
                 }`}
               >
                 {label}
               </button>
             );
           })}
         </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            <div className="relative w-full sm:w-64">
              <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-400">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  className="h-4 w-4"
                >
                  <circle cx="11" cy="11" r="6" />
                  <path d="m16 16 4 4" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search by customer, amount, or status…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-9 w-full rounded-full border border-white/10 bg-white/5 pl-9 pr-3 text-xs text-zinc-100 placeholder:text-zinc-400 outline-none ring-yellow-400/50 transition focus:border-yellow-300/80 focus:bg-black/30 focus:ring-2"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-zinc-400">Sort by</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-9 rounded-full border border-white/10 bg-white/5 px-3 text-xs text-zinc-100 outline-none ring-yellow-300/50 transition hover:border-yellow-300/80 focus:border-yellow-300/80 focus:bg-black/40 focus:ring-2"
              >
                <option value="Customer">Customer Name</option>
                <option value="Amount">Amount</option>
                <option value="Date">Date</option>
              </select>
            </div>

            <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("card")}
                className={`rounded-full px-3 py-1.5 transition ${
                  viewMode === "card"
                    ? "bg-yellow-300 text-black"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
                title="Card view"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded-full px-3 py-1.5 transition ${
                  viewMode === "list"
                    ? "bg-yellow-300 text-black"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
                title="List view"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
              </button>
            </div>
          </div>
         </div>

        {loading && <InvoiceSkeleton />}
        {error && !loading && (
          <p className="text-sm text-amber-300/90">{error}</p>
        )}
        {!loading && !error && filteredInvoices.length === 0 && (
          <p className="text-sm text-zinc-300/80">
            {filter === "All"
              ? "No invoices found yet. They will appear here after the Tally automation generates PDF invoices."
              : filter === "Approved"
              ? "No invoices have been approved yet. Approve an invoice from the list to see it here."
              : filter === "Pending"
              ? "No pending invoices for now. New invoices from your Tally automation will appear here."
              : "No invoices match this status right now."}
          </p>
        )}

        {viewMode === "list" ? (
          <div className="space-y-2">
            {filteredInvoices.map((invoice, index) => (
              <motion.div
                key={invoice.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.03 }}
              >
                <InvoiceListRow
                  invoice={invoice}
                  onApprove={(inv, overrideEmail) => handleApprove(inv ?? invoice, overrideEmail)}
                  onReject={() => handleReject(invoice.id, invoice.name)}
                  onDelete={() => handleDelete(invoice.id, invoice.name)}
                  onSecondReminder={() => handleSecondReminder(invoice)}
                />
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredInvoices.map((invoice, index) => (
              <motion.div
                key={invoice.id}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  delay: 0.1 + index * 0.06,
                  type: "spring",
                  stiffness: 140,
                  damping: 14,
                }}
              >
                <InvoiceCard
                  invoice={invoice}
                  onDelete={() => handleDelete(invoice.id, invoice.name)}
                  onApprove={(inv, overrideEmail) => handleApprove(inv ?? invoice, overrideEmail)}
                  onReject={() => handleReject(invoice.id, invoice.name)}
                  onSecondReminder={() => handleSecondReminder(invoice)}
                />
              </motion.div>
            ))}
          </div>
        )}
       </motion.section>

       {deletedInvoices.length > 0 && (
         <button
           type="button"
           onClick={() => setIsBinOpen(true)}
           className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-red-500/20 px-4 py-2 text-xs font-medium text-red-100 shadow-lg shadow-red-900/40 backdrop-blur hover:bg-red-500/30"
           title="Open Recycle Bin"
         >
           <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-500/70">
             <svg
               xmlns="http://www.w3.org/2000/svg"
               viewBox="0 0 24 24"
               fill="none"
               stroke="currentColor"
               strokeWidth="2"
               className="h-3.5 w-3.5"
             >
               <polyline points="3 6 5 6 21 6" />
               <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
             </svg>
           </span>
           <span>Recycle Bin</span>
           <span className="rounded-full bg-red-500/60 px-2 py-0.5 text-[0.65rem]">
             {deletedInvoices.length}
           </span>
         </button>
       )}

       {isBinOpen && (
         <div
           className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm"
           onClick={() => setIsBinOpen(false)}
         >
           <div
             className="flex h-full w-full max-w-md flex-col border-l border-red-500/30 bg-slate-950/95 p-4 text-xs text-red-50"
             onClick={(e) => e.stopPropagation()}
           >
             <div className="mb-3 flex items-center justify-between gap-2">
               <div className="flex items-center gap-2">
                 <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-red-500/40">
                   <svg
                     xmlns="http://www.w3.org/2000/svg"
                     viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     strokeWidth="2"
                     className="h-4 w-4"
                   >
                     <polyline points="3 6 5 6 21 6" />
                     <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                   </svg>
                 </span>
                 <div>
                   <p className="text-sm font-semibold">Recycle Bin</p>
                   <p className="text-[0.7rem] text-red-200/80">
                     Deleted invoices won&apos;t appear in your main queue.
                   </p>
                 </div>
               </div>
               <button
                 type="button"
                 onClick={() => setIsBinOpen(false)}
                 className="rounded-full bg-white/5 p-1.5 text-red-100 hover:bg-white/10"
               >
                 <svg
                   xmlns="http://www.w3.org/2000/svg"
                   viewBox="0 0 24 24"
                   fill="none"
                   stroke="currentColor"
                   strokeWidth="2"
                   className="h-4 w-4"
                 >
                   <line x1="18" y1="6" x2="6" y2="18" />
                   <line x1="6" y1="6" x2="18" y2="18" />
                 </svg>
               </button>
             </div>

            <div className="mb-2 flex items-center justify-end gap-2 text-[0.7rem]">
               {deletedInvoices.length > 0 && (
                 <button
                   type="button"
                   onClick={() => {
                     if (!deletedInvoices.length) return;
                     const idsToPerma = [
                       ...new Set([
                         ...permaDeletedIds,
                         ...deletedInvoices.map((inv) => inv.id),
                       ]),
                     ];
                     persistPermaDeletedIds(idsToPerma);
                     setDeletedInvoices([]);
                     persistDeletedIds([]);
                     showToast("Recycle Bin emptied.", "info");
                   }}
                   className="rounded-full border border-red-400/60 bg-red-500/20 px-3 py-1.5 font-semibold text-red-100 hover:bg-red-500/30"
                 >
                   Empty bin
                 </button>
               )}
             </div>

             <div className="flex-1 overflow-y-auto">
               {deletedInvoices.length === 0 ? (
                 <p className="text-[0.75rem] text-red-200/80">
                   No deleted invoices yet.
                 </p>
               ) : (
                 <ul className="space-y-2">
                   {deletedInvoices.map((inv, idx) => (
                     <li
                       key={`${inv.id}-${idx}`}
                       className="flex items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2"
                     >
                       <div className="min-w-0 flex-1">
                         <p className="truncate text-[0.8rem] font-medium">
                           {inv.name}
                         </p>
                         <p className="text-[0.7rem] text-red-100/80">
                           {inv.amount} · Due {inv.dueDate}
                         </p>
                       </div>
                       <div className="flex items-center gap-2">
                         <button
                           type="button"
                           onClick={() => {
                             // restore
                             setDeletedInvoices((prev) =>
                               prev.filter((d, j) => !(d.id === inv.id && j === idx)),
                             );
                             setInvoices((prev) => [inv, ...prev]);
                             const nextIds = deletedIds.filter((d) => d !== inv.id);
                             persistDeletedIds(nextIds);
                             showToast(
                               `${inv.name} invoice restored from Recycle Bin.`,
                               "success",
                             );
                           }}
                           className="rounded-full bg-emerald-500/80 px-3 py-1.5 text-[0.7rem] font-semibold text-white hover:bg-emerald-500"
                         >
                           Restore
                         </button>
                         <button
                           type="button"
                           onClick={() => {
                             // permanently delete this one
                             setDeletedInvoices((prev) =>
                               prev.filter((d, j) => !(d.id === inv.id && j === idx)),
                             );
                             const nextIds = deletedIds.filter((d) => d !== inv.id);
                             persistDeletedIds(nextIds);
                             const nextPerma = [
                               ...new Set([...permaDeletedIds, inv.id]),
                             ];
                             persistPermaDeletedIds(nextPerma);
                             showToast(
                               `${inv.name} invoice permanently deleted.`,
                               "info",
                             );
                           }}
                           className="rounded-full border border-red-400/60 bg-red-500/20 px-3 py-1.5 text-[0.7rem] font-semibold text-red-100 hover:bg-red-500/30"
                         >
                           Delete
                         </button>
                       </div>
                     </li>
                   ))}
                 </ul>
               )}
             </div>
           </div>
         </div>
       )}

      {toast && (
        <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 transform">
          <div className="flex items-center gap-2 rounded-full border border-yellow-300/50 bg-black/90 px-4 py-2 text-xs font-medium text-yellow-100 shadow-lg shadow-black/50">
             <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-yellow-300/25">
               <svg
                 xmlns="http://www.w3.org/2000/svg"
                 viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 strokeWidth="2"
                 className="h-3 w-3"
               >
                 <polyline points="20 6 9 17 4 12" />
               </svg>
             </span>
             <span>{toast.message}</span>
           </div>
         </div>
       )}

       {rejectedInvoices.length > 0 && (
         <button
           type="button"
           onClick={() => setIsRejectedOpen(true)}
           className="fixed top-20 right-6 z-40 inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/20 px-4 py-2 text-xs font-medium text-amber-50 shadow-lg shadow-amber-900/40 backdrop-blur hover:bg-amber-500/30"
           title="View rejected invoices"
         >
           <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/80">
             <svg
               xmlns="http://www.w3.org/2000/svg"
               viewBox="0 0 24 24"
               fill="none"
               stroke="currentColor"
               strokeWidth="2"
               className="h-3.5 w-3.5"
             >
               <circle cx="12" cy="12" r="10" />
               <line x1="8" y1="12" x2="12" y2="12" />
               <line x1="12" y1="12" x2="16" y2="12" />
             </svg>
           </span>
           <span>Rejected</span>
           <span className="rounded-full bg-amber-500/70 px-2 py-0.5 text-[0.65rem]">
             {rejectedInvoices.length}
           </span>
         </button>
       )}

       {isRejectedOpen && (
         <div
           className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm"
           onClick={() => setIsRejectedOpen(false)}
         >
           <div
             className="flex h-full w-full max-w-md flex-col border-l border-amber-400/40 bg-slate-950/95 p-4 text-xs text-amber-50"
             onClick={(e) => e.stopPropagation()}
           >
             <div className="mb-3 flex items-center justify-between gap-2">
               <div className="flex items-center gap-2">
                 <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/40">
                   <svg
                     xmlns="http://www.w3.org/2000/svg"
                     viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     strokeWidth="2"
                     className="h-4 w-4"
                   >
                     <circle cx="12" cy="12" r="10" />
                     <line x1="8" y1="12" x2="16" y2="12" />
                   </svg>
                 </span>
                 <div>
                   <p className="text-sm font-semibold">Rejected invoices</p>
                   <p className="text-[0.7rem] text-amber-100/80">
                     These invoices were rejected and removed from the main
                     queue.
                   </p>
                 </div>
               </div>
               <button
                 type="button"
                 onClick={() => setIsRejectedOpen(false)}
                 className="rounded-full bg-white/5 p-1.5 text-amber-50 hover:bg-white/10"
               >
                 <svg
                   xmlns="http://www.w3.org/2000/svg"
                   viewBox="0 0 24 24"
                   fill="none"
                   stroke="currentColor"
                   strokeWidth="2"
                   className="h-4 w-4"
                 >
                   <line x1="18" y1="6" x2="6" y2="18" />
                   <line x1="6" y1="6" x2="18" y2="18" />
                 </svg>
               </button>
             </div>

             <div className="flex-1 overflow-y-auto">
               {rejectedInvoices.length === 0 ? (
                 <p className="text-[0.75rem] text-amber-100/80">
                   No rejected invoices.
                 </p>
               ) : (
                 <ul className="space-y-2">
                   {rejectedInvoices.map((inv, idx) => (
                     <li
                       key={`${inv.id}-${idx}`}
                       className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2"
                     >
                       <div className="min-w-0 flex-1">
                         <p className="truncate text-[0.8rem] font-medium">
                           {inv.name}
                         </p>
                         <p className="text-[0.7rem] text-amber-100/80">
                           {inv.amount} · Due {inv.dueDate}
                         </p>
                       </div>
                       <button
                         type="button"
                         onClick={() => setPreviewRejected(inv)}
                         className="rounded-full bg-white/10 px-3 py-1.5 text-[0.7rem] font-semibold text-amber-50 hover:bg-white/15"
                       >
                         Preview
                       </button>
                       <button
                         type="button"
                         onClick={() => {
                           // permanently delete from rejected bucket
                           setRejectedInvoices((prev) =>
                             prev.filter((r, j) => !(r.id === inv.id && j === idx)),
                           );
                           const nextRejectedIds = rejectedIds.filter(
                             (id) => id !== inv.id,
                           );
                           persistRejectedIds(nextRejectedIds);
                           const nextPerma = [
                             ...new Set([...permaDeletedIds, inv.id]),
                           ];
                           persistPermaDeletedIds(nextPerma);
                           showToast(
                             `${inv.name} invoice permanently deleted.`,
                             "info",
                           );
                         }}
                         className="rounded-full border border-red-400/60 bg-red-500/20 px-3 py-1.5 text-[0.7rem] font-semibold text-red-100 hover:bg-red-500/30"
                       >
                         Delete
                       </button>
                     </li>
                   ))}
                 </ul>
               )}
             </div>
           </div>
         </div>
       )}

       {previewRejected && (
         <PDFViewerModal
           isOpen={!!previewRejected}
           onClose={() => setPreviewRejected(null)}
           invoice={previewRejected}
         />
       )}
     </div>
   );
 }
