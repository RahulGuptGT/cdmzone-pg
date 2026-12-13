import Link from "next/link";
import { LiveDemoButton } from "@/components/LiveDemoButton";
import { InteractiveHeroCheckout } from "@/components/InteractiveHeroCheckout";
import {
  QrCode,
  Smartphone,
  Mail,
  KeyRound,
  Palette,
  ArrowRight,
  Zap,
  Globe,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";

export default function HomePage() {
  return (
    <div
      className="min-h-screen text-slate-900"
      style={{
        backgroundColor: "#f6f5f0",
        backgroundImage:
          "radial-gradient(rgba(28, 25, 23, 0.12) 1.25px, transparent 1.25px)",
        backgroundSize: "24px 24px",
      }}
    >
      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-30 bg-[#f6f5f0]/90 backdrop-blur border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/cdmzone-logo.png"
              alt="CDM Zone"
              className="w-9 h-9 rounded-xl bg-white border border-stone-200 object-contain p-0.5 shadow-xs"
            />
            <div>
              <div className="font-extrabold text-base tracking-tight leading-none text-slate-900">
                CDM Zone
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-[#2d60d3] uppercase">
                Dynamic QR Engine
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#developers" className="hover:text-slate-900">
              Developers
            </a>
            <a href="#faq" className="hover:text-slate-900">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 px-3 py-2 rounded-lg border border-stone-300 bg-white/80"
            >
              Merchant Login
            </Link>
            <Link
              href="/signup"
              className="text-xs sm:text-sm font-semibold bg-[#2d60d3] hover:bg-[#224fae] text-white px-3.5 sm:px-4 py-2 rounded-lg transition flex items-center gap-1 shadow-sm"
            >
              Get Started Free <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section (2-Column Split like PayQ) */}
      <section className="max-w-6xl mx-auto px-4 pt-12 pb-16 grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#edf2fc] border border-[#cad9f7] text-[#2d60d3] text-xs font-semibold">
            <Zap className="w-3.5 h-3.5" /> Dynamic UPI QR &amp; Webhook Engine
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-slate-900">
            Order-locked UPI QR codes.{" "}
            <span className="text-[#2d60d3]">Money straight to your bank.</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
            CDM Zone generates a dynamic Razorpay-style QR for every order, locks the exact
            amount, and verifies payment automatically via your read-only Gmail or native
            Android Observer APK — with <strong>0% platform commission</strong>.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="px-6 py-3.5 rounded-xl bg-[#2d60d3] hover:bg-[#224fae] text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-blue-600/20 transition"
            >
              Create Free Account <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/docs"
              className="px-5 py-3.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-slate-800 font-semibold text-sm transition"
            >
              &lt;/&gt; View API Docs
            </Link>
            <LiveDemoButton />
          </div>

          {/* 3 Key Metrics */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-stone-200/80 max-w-lg">
            <div>
              <div className="text-2xl font-extrabold text-slate-900">0%</div>
              <div className="text-xs text-slate-500">Platform Commission</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-slate-900">Direct</div>
              <div className="text-xs text-slate-500">Bank Settlements</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-emerald-600">&lt; 6s</div>
              <div className="text-xs text-slate-500">Auto UTR Sync</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <InteractiveHeroCheckout />
        </div>
      </section>

      {/* Service Scope & Legal Notice */}
      <section className="max-w-6xl mx-auto px-4 pb-12">
        <div className="bg-[#fbfaf6] border border-stone-200 border-l-4 border-l-[#2d60d3] rounded-xl p-4 sm:p-5 text-xs text-slate-600 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <strong className="text-slate-900">Service Scope:</strong> CDM Zone PG (
            <code>pg.cdmzone.in</code>) provides Dynamic UPI QR generation, checkout UI, and
            read-only observation software. Funds settle directly into your own UPI/bank
            account without any intermediary custody.
          </div>
          <div className="flex items-center gap-3 shrink-0 font-semibold text-[#2d60d3]">
            <Link href="/privacy-policy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-slate-900">How CDM Zone PG Works</h2>
          <p className="text-sm text-slate-500 mt-2">
            Go live on your website or mobile app in under 5 minutes.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              num: "01",
              title: "Create Dynamic Order",
              desc: "Call POST /api/v1/orders from your backend or generate a no-code Payment Link from your dashboard.",
            },
            {
              num: "02",
              title: "Customer Scans or Shares QR",
              desc: "Buyers see your branded Razorpay-style modal, scan the QR, or tap Share QR to open GPay / PhonePe / Paytm.",
            },
            {
              num: "03",
              title: "Auto-Verified & Webhook Fired",
              desc: "Your read-only Gmail or Android Observer APK detects the bank credit and fires an HMAC-signed webhook.",
            },
          ].map((s) => (
            <div
              key={s.num}
              className="bg-[#fbfaf6] p-6 rounded-2xl border border-stone-200 space-y-3"
            >
              <div className="inline-block text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#edf2fc] text-[#2d60d3]">
                {s.num}
              </div>
              <h3 className="font-bold text-lg text-slate-900">{s.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Enterprise Features */}
      <section id="features" className="max-w-6xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-slate-900">
            Built for Indian Websites &amp; Mobile Apps
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: KeyRound,
              title: "Self-Serve API Keys & Webhooks",
              desc: "Generate Live & Test API keys (pk_live / sk_live) with HMAC-SHA256 signed webhooks and 1-click retry.",
            },
            {
              icon: Palette,
              title: "5+ Checkout Themes & Logo",
              desc: "Pick Classic Blue, Dark Modern, Glass Blue, Emerald Luxe, or Modern Slate with your own brand logo.",
            },
            {
              icon: QrCode,
              title: "Share QR to Any UPI App",
              desc: "100% NPCI-compliant QR flow with Share Sheet support for GPay, PhonePe, Paytm, and BHIM.",
            },
            {
              icon: Smartphone,
              title: "Native Android Observer APK",
              desc: "Download our signed read-only Kotlin APK directly from your dashboard and pair in 2 seconds via QR.",
            },
            {
              icon: Mail,
              title: "6-Second Auto Gmail / IMAP Sync",
              desc: "Connect your bank Gmail via Continue with Google (read-only) or custom domain IMAP with zero manual clicking.",
            },
            {
              icon: Globe,
              title: "No-Code Payment Links & CSV",
              desc: "Create shareable payment links without coding, filter transactions by date, and export CSV ledgers.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="p-6 rounded-2xl bg-[#fbfaf6] border border-stone-200 hover:border-[#2d60d3]/40 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-[#edf2fc] text-[#2d60d3] flex items-center justify-center mb-4">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base text-slate-900 mb-1.5">{f.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Developer Ready Section */}
      <section id="developers" className="max-w-6xl mx-auto px-4 py-12">
        <div className="bg-[#fbfaf6] rounded-3xl border border-stone-200 p-6 md:p-10 grid lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Developer Ready REST API
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Integrate once and accept UPI payments across Next.js, PHP, Python, React
              Native, Flutter, or Native Android.
            </p>
            <ul className="space-y-2 text-sm text-slate-700">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Idempotent order creation (`Idempotency-Key`)
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                HMAC-SHA256 signed webhooks with 12-digit UTR
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Drop-in `checkout.js` modal &amp; mobile bottom sheet
              </li>
            </ul>
            <div className="pt-2">
              <Link
                href="/docs"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                View Full API Documentation <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="bg-[#0f172a] text-slate-100 rounded-2xl p-5 font-mono text-xs overflow-x-auto shadow-xl">
            <div className="text-slate-400 mb-3">POST https://pg.cdmzone.in/api/v1/orders</div>
            <pre className="text-cyan-300 leading-relaxed">
{`curl -X POST https://pg.cdmzone.in/api/v1/orders \\
  -H "Authorization: Bearer sk_live_..." \\
  -H "Idempotency-Key: order_101" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount_paise": 49900,
    "description": "Pro Batch",
    "return_url": "https://yoursite.com/success"
  }'`}
            </pre>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-4 py-12 space-y-4">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-center text-slate-900 mb-6">
          Frequently Asked Questions
        </h2>
        {[
          {
            q: "Do I need a merchant UPI account or GST?",
            a: "No! You can connect your personal or business UPI ID (VPA) and receive funds directly into your bank account with 0% platform commission.",
          },
          {
            q: "How does automatic payment verification work?",
            a: "Connect your bank-linked Gmail in Read-Only mode (via Continue with Google or IMAP) or install our signed Android Observer APK. Whenever a credit arrives, your open order is verified automatically in ~6 seconds.",
          },
          {
            q: "Why does checkout use QR + Share QR instead of UPI Intent links?",
            a: "Per NPCI guidelines, deep-link intents are restricted on P2P/non-merchant VPAs. Scanning or sharing the QR image to GPay/PhonePe/Paytm works reliably on every UPI ID.",
          },
        ].map((item) => (
          <div key={item.q} className="bg-[#fbfaf6] p-5 rounded-xl border border-stone-200">
            <h3 className="font-bold text-sm text-slate-900">{item.q}</h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </section>

      {/* Dark Footer */}
      <footer className="bg-[#0f172a] text-slate-300 py-10 px-4 mt-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <img
              src="/cdmzone-logo.png"
              alt="CDM Zone"
              className="w-7 h-7 rounded-lg bg-white object-contain p-0.5"
            />
            <span>© 2026 CDM Zone Payment Gateway (pg.cdmzone.in)</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/docs" className="hover:text-white">
              API Docs
            </Link>
            <Link href="/privacy-policy" className="hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms of Service
            </Link>
            <a href="mailto:cdmzone@rahulgupta.site" className="hover:text-white flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
