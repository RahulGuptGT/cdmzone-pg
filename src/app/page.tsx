import Link from "next/link";
import { LiveDemoButton } from "@/components/LiveDemoButton";
import {
  ShieldCheck,
  QrCode,
  Smartphone,
  Mail,
  KeyRound,
  Palette,
  ArrowRight,
  Zap,
  Globe,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Nav */}
      <header className="border-b border-white/10 bg-slate-950/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/cdmzone-logo.png"
              alt="CDM Zone"
              className="w-9 h-9 rounded-xl bg-white object-contain p-0.5 shadow-lg shadow-blue-600/20"
            />
            <div>
              <span className="font-bold text-lg tracking-tight">CDM Zone PG</span>
              <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                pg.cdmzone.in
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/docs"
              className="text-xs sm:text-sm font-medium text-slate-300 hover:text-white px-2 sm:px-3 py-2"
            >
              Docs
            </Link>
            <Link
              href="/login"
              className="text-xs sm:text-sm font-medium text-slate-300 hover:text-white px-2 sm:px-3 py-2"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="text-xs sm:text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white px-3 sm:px-4 py-2 rounded-lg transition flex items-center gap-1"
            >
              Get Started <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold mb-6">
          <Zap className="w-3.5 h-3.5" /> 0% Gateway Fee • Direct-to-Bank UPI Settlement
        </div>
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight max-w-4xl mx-auto">
          Razorpay-Grade UPI Gateway for Your{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
            Websites &amp; Mobile Apps
          </span>
        </h1>
        <p className="mt-5 text-lg text-slate-400 max-w-2xl mx-auto">
          Create your merchant account in 60 seconds, add your personal or business UPI ID,
          upload your logo, connect your read-only bank email or native Android Observer APK,
          and start accepting instant UPI payments.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/signup"
            className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold text-sm flex items-center gap-2 shadow-xl shadow-blue-600/25 transition"
          >
            Create Merchant Account <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/dashboard"
            className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm transition"
          >
            Open Merchant Dashboard
          </Link>
          <LiveDemoButton />
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 pb-24 grid md:grid-cols-3 gap-6">
        {[
          {
            icon: KeyRound,
            title: "Self-Serve API Keys & Webhooks",
            desc: "Generate Live & Test API keys (pk_live / sk_live) with HMAC-SHA256 signed webhooks for instant backend fulfillment.",
          },
          {
            icon: Palette,
            title: "100% White-Label Checkout",
            desc: "Upload your brand logo and pick your theme color. Your customers see your brand in a sleek Razorpay-style modal.",
          },
          {
            icon: QrCode,
            title: "Dynamic Vector QR & App Intents",
            desc: "Auto-generates crisp UPI QR codes with unique paise offsets plus 1-tap GPay, PhonePe, Paytm, and BHIM deep links.",
          },
          {
            icon: Smartphone,
            title: "Native Android Observer APK",
            desc: "Download our read-only Kotlin Android APK from your dashboard and pair via QR code to auto-verify bank SMS & notifications.",
          },
          {
            icon: Mail,
            title: "Read-Only Bank Email Sync",
            desc: "Connect your bank alert Gmail/IMAP account in strict read-only mode to parse credit alerts and auto-mark orders paid.",
          },
          {
            icon: Globe,
            title: "Websites & Mobile Apps Ready",
            desc: "Drop-in checkout.js script for websites and clean REST + upi://pay intent APIs for React Native, Flutter, Android & iOS.",
          },
        ].map((f) => (
          <div
            key={f.title}
            className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-blue-500/40 transition"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center mb-4">
              <f.icon className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-lg mb-2">{f.title}</h3>
            <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-slate-950/90 py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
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
            <a href="mailto:cdmzone@rahulgupta.site" className="hover:text-white">
              Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
