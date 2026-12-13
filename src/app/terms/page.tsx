import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-slate-950 text-white border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/cdmzone-logo.png"
              alt="CDM Zone"
              className="w-8 h-8 rounded-lg bg-white object-contain p-0.5"
            />
            <span className="font-bold">CDM Zone PG</span>
          </Link>
          <Link href="/" className="text-xs text-slate-300 hover:text-white flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 md:p-10 space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">Terms of Service</h1>
            <p className="text-xs text-slate-500 mt-1">
              Last Updated: December 13, 2026 • CDM Zone Payment Gateway (pg.cdmzone.in)
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">1. Platform Nature</h2>
            <p>
              CDM Zone Payment Gateway (<code>pg.cdmzone.in</code>) provides checkout UI,
              dynamic UPI QR generation, order tracking, and read-only notification/email
              observation software. CDM Zone PG does not hold, pool, or custody customer
              funds; all UPI transfers occur directly between the buyer&apos;s bank and the
              merchant&apos;s configured UPI VPA.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">2. Merchant Responsibilities</h2>
            <p>
              Merchants are solely responsible for verifying that their receiving UPI account
              and business activities comply with applicable NPCI, RBI, and bank terms of
              service, as well as reconciling bank statements before fulfilling high-value
              orders.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">3. Prohibited Activities</h2>
            <p>
              You may not use CDM Zone PG for fraudulent transactions, unauthorized money
              transmission, phishing, or any illegal goods or services. Accounts violating
              these terms may be suspended immediately.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">4. Contact</h2>
            <p>
              For legal or support inquiries, contact{" "}
              <a href="mailto:cdmzone@rahulgupta.site" className="text-blue-600 underline">
                cdmzone@rahulgupta.site
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
