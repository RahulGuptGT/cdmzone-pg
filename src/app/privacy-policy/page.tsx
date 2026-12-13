import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPolicyPage() {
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
            <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
            <p className="text-xs text-slate-500 mt-1">
              Last Updated: December 13, 2026 • CDM Zone Payment Gateway (pg.cdmzone.in)
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">1. Information We Collect</h2>
            <p>
              When you register as a merchant on <strong>CDM Zone Payment Gateway</strong>{" "}
              (<code>pg.cdmzone.in</code>), we collect your business name, email address,
              brand assets (logo, theme color), configured UPI IDs (VPAs), and payment
              order metadata necessary to operate the checkout portal.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">
              2. Google User Data &amp; Read-Only Gmail Access
            </h2>
            <p>
              If you choose to sign in with Google, we access only your basic profile
              information (<code>openid</code>, <code>email</code>, <code>profile</code>) to
              authenticate your account.
            </p>
            <p>
              If you explicitly connect a bank-linked Gmail account inside{" "}
              <strong>Dashboard → Email &amp; Android APK</strong>, we request strict
              read-only access (<code>https://www.googleapis.com/auth/gmail.readonly</code>).
              We use this permission solely to read incoming bank credit-alert emails and
              match them against your open payment orders. We never send, modify, or delete
              emails, and we never sell or share Google user data with third parties or AI
              training models.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">
              3. Android Observer App (Read-Only)
            </h2>
            <p>
              Our optional Android Observer APK reads incoming banking SMS and UPI payment
              notifications locally on your paired device and transmits only credit-alert
              metadata signed with HMAC-SHA256 to your merchant account for order
              verification.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">4. Data Security &amp; Deletion</h2>
            <p>
              OAuth refresh tokens and IMAP passwords are encrypted at rest using AES-256-GCM.
              All database tables enforce Row-Level Security (RLS). You may disconnect your
              email or delete your observer devices at any time from your dashboard, or request
              full account deletion at{" "}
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
