 "use client";

 import { signIn, useSession } from "next-auth/react";
 import { useEffect } from "react";
 import { useRouter } from "next/navigation";

 export default function Home() {
   const { status } = useSession();
   const router = useRouter();

   useEffect(() => {
     if (status === "authenticated") {
       router.replace("/dashboard");
     }
   }, [status, router]);

   return (
     <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
       <div className="mx-auto max-w-2xl space-y-8">
         <div className="space-y-4">
           <h1 className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-sky-400 bg-clip-text text-4xl font-semibold tracking-tight text-transparent sm:text-5xl">
             Tally Automation
           </h1>
           <p className="text-lg leading-relaxed text-zinc-300 sm:text-xl">
             Automate invoice processing and sync seamlessly with Tally. Review,
             approve or reject invoices from a single dashboard— No manual data
             entry, fewer errors and faster workflows.
           </p>
         </div>

         <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-left backdrop-blur-sm">
           <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-emerald-300/90">
             What you can do
           </h2>
           <ul className="space-y-2 text-sm text-zinc-300">
             <li className="flex items-center gap-2">
               <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
               View, search and filter invoices by Customer, Date or Amount
             </li>
             <li className="flex items-center gap-2">
               <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
               Preview PDFs and approve or reject with one click
             </li>
             <li className="flex items-center gap-2">
               <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
               Keep everything in sync with your Tally backend
             </li>
           </ul>
         </div>

         <button
           onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
           className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-500 px-8 py-3.5 text-base font-semibold text-slate-950 shadow-lg shadow-emerald-500/30 transition hover:from-emerald-300 hover:to-cyan-400 hover:shadow-emerald-500/40"
         >
           Sign in with Google to open Dashboard
           <svg
             xmlns="http://www.w3.org/2000/svg"
             viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             strokeWidth="2"
             strokeLinecap="round"
             strokeLinejoin="round"
             className="h-5 w-5"
           >
             <path d="M5 12h14" />
             <path d="m12 5 7 7-7 7" />
           </svg>
         </button>
       </div>
     </div>
   );
 }
