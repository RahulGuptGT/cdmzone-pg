import Link from "next/link";
import {
  ShieldCheck,
  ArrowLeft,
  Terminal,
  Webhook,
  Smartphone,
  Globe,
  Mail,
  QrCode,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="bg-slate-950 text-white border-b border-white/10 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/cdmzone-logo.png"
              alt="CDM Zone"
              className="w-8 h-8 rounded-lg bg-white object-contain p-0.5"
            />
            <span className="font-bold">CDM Zone PG — Developer Docs</span>
            <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              v1.0
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/" className="text-slate-300 hover:text-white flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> Home
            </Link>
            <Link
              href="/dashboard"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold text-xs"
            >
              Merchant Dashboard
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6 md:py-10 grid lg:grid-cols-4 gap-6 md:gap-8">
        {/* Mobile Horizontal Pill TOC */}
        <div className="lg:hidden flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">
          {[
            { href: "#how-it-works", label: "How It Works" },
            { href: "#authentication", label: "Auth" },
            { href: "#create-order", label: "Create Order" },
            { href: "#verify-order", label: "Verify" },
            { href: "#web-sdk", label: "Web SDK" },
            { href: "#mobile-apps", label: "Mobile Apps" },
            { href: "#webhooks", label: "Webhooks" },
            { href: "#observers", label: "Observers" },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700"
            >
              {item.label}
            </a>
          ))}
        </div>

        {/* Desktop Sidebar TOC */}
        <aside className="hidden lg:block lg:col-span-1 space-y-2 text-sm lg:sticky lg:top-24 lg:self-start">
          <div className="font-bold text-slate-900 mb-3 uppercase text-xs tracking-wider">
            Documentation
          </div>
          {[
            { href: "#how-it-works", label: "1. How It Works" },
            { href: "#authentication", label: "2. Authentication & Keys" },
            { href: "#create-order", label: "3. Create Order API" },
            { href: "#verify-order", label: "4. Verify Order API" },
            { href: "#web-sdk", label: "5. Website Checkout SDK" },
            { href: "#mobile-apps", label: "6. Mobile App Integration" },
            { href: "#webhooks", label: "7. Webhooks & HMAC" },
            { href: "#observers", label: "8. Email & Android Observers" },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="block px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium"
            >
              {item.label}
            </a>
          ))}
        </aside>

        {/* Main Docs Content */}
        <main className="lg:col-span-3 min-w-0 space-y-6 md:space-y-10">
          {/* Intro */}
          <section className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200">
            <h1 className="text-3xl font-extrabold text-slate-900">
              CDM Zone Payment Gateway (`pg.cdmzone.in`)
            </h1>
            <p className="mt-2 text-slate-600 leading-relaxed">
              Accept direct-to-bank UPI payments across your websites and mobile applications
              with a Razorpay-style checkout modal, dynamic Vector QR codes, 1-tap UPI app
              deep links, and automated read-only bank observation.
            </p>
            <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex gap-3 text-xs text-amber-900">
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
              <div>
                <strong>Important:</strong> Always verify payment status on your backend via{" "}
                <code>GET /api/v1/orders</code> or a signed HMAC webhook before fulfilling
                orders. Never trust client-side checkout callbacks alone.
              </div>
            </div>
          </section>

          {/* 1. How It Works */}
          <section id="how-it-works" className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <QrCode className="w-5 h-5 text-blue-600" /> 1. End-to-End Architecture Flow
            </h2>
            <ol className="space-y-3 text-sm text-slate-700 list-decimal list-inside">
              <li>
                <strong>Merchant Setup:</strong> Sign up at{" "}
                <code>https://pg.cdmzone.in/signup</code>, upload your brand logo, add your
                personal/business UPI ID (VPA), and generate your API keys.
              </li>
              <li>
                <strong>Order Creation:</strong> Your backend calls{" "}
                <code>POST /api/v1/orders</code> with <code>amount_paise</code>. The gateway
                assigns an active VPA and applies a <strong>Unique Paise Offset</strong> (if
                needed) to prevent concurrent amount collisions.
              </li>
              <li>
                <strong>Checkout Experience:</strong> Websites open the Razorpay-style iframe
                modal via <code>checkout.js</code>; mobile apps launch{" "}
                <code>upi_intent_url</code> or <code>checkout_url</code>.
              </li>
              <li>
                <strong>Automated Verification:</strong> When the buyer pays via GPay, PhonePe,
                Paytm, or BHIM, your paired <strong>Native Android Observer APK</strong> or{" "}
                <strong>Read-Only Bank Email</strong> detects the credit alert and marks the
                order <code>VERIFIED</code>.
              </li>
              <li>
                <strong>Instant Fulfillment:</strong> CDM Zone PG updates the checkout UI in
                real time and sends an HMAC-SHA256 signed webhook to your backend.
              </li>
            </ol>
          </section>

          {/* 2. Authentication */}
          <section id="authentication" className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-3">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Terminal className="w-5 h-5 text-blue-600" /> 2. Authentication &amp; Modes
            </h2>
            <p className="text-sm text-slate-600">
              Authenticate server-to-server requests using your Secret Key (<code>sk_live_...</code>{" "}
              or <code>sk_test_...</code>) in the <code>Authorization</code> header:
            </p>
            <pre className="bg-slate-950 text-cyan-300 p-4 rounded-xl text-xs font-mono overflow-x-auto">
{`Authorization: Bearer sk_live_your_secret_key`}
            </pre>
            <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <strong className="text-amber-900">Test Mode (`sk_test_...`)</strong>
                <p className="text-amber-800 mt-1">
                  Displays a &ldquo;Simulate Successful Test Payment&rdquo; button inside checkout
                  for end-to-end testing without real money.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <strong className="text-emerald-900">Live Mode (`sk_live_...`)</strong>
                <p className="text-emerald-800 mt-1">
                  Requires at least one active UPI ID (VPA) in your dashboard. Accepts real
                  UPI payments verified by your observers.
                </p>
              </div>
            </div>
          </section>

          {/* 3. Create Order API */}
          <section id="create-order" className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-xl font-bold">3. Create Payment Order</h2>
            <div className="text-xs font-mono bg-slate-100 px-3 py-2 rounded-lg text-slate-800">
              POST https://pg.cdmzone.in/api/v1/orders
            </div>
            <pre className="bg-slate-950 text-slate-100 p-4 rounded-xl text-xs font-mono overflow-x-auto">
{`// Request Body (JSON)
{
  "amount_paise": 49900,          // Required: ₹499.00 (integer paise >= 100)
  "external_order_id": "INV-101", // Optional: Your internal order/invoice ID
  "description": "Pro Plan",      // Optional: Shown in checkout header
  "return_url": "https://yoursite.com/payment-status",
  "customer": {
    "name": "Rahul",
    "email": "rahul@example.com",
    "phone": "9876543210"
  },
  "metadata": { "plan": "pro" }
}

// Response (200 OK)
{
  "id": "ord_9f3a1c8e2b4d...",
  "mode": "live",
  "amount_paise": 49900,
  "payable_amount_paise": 49900,
  "currency": "INR",
  "status": "ACTIVE",
  "vpa": "yourname@okicici",
  "upi_intent_url": "upi://pay?pa=yourname@okicici&pn=...",
  "checkout_url": "https://pg.cdmzone.in/pay/ord_9f3a1c8e2b4d...",
  "expires_at": "2026-12-13T08:30:00.000Z"
}`}
            </pre>
          </section>

          {/* 4. Verify Order API */}
          <section id="verify-order" className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-3">
            <h2 className="text-xl font-bold">4. Check / Verify Order Status</h2>
            <div className="text-xs font-mono bg-slate-100 px-3 py-2 rounded-lg text-slate-800">
              GET https://pg.cdmzone.in/api/v1/orders?id=ord_9f3a1c8e2b4d
            </div>
            <p className="text-sm text-slate-600">
              Returns the full order object including <code>status</code> (<code>ACTIVE</code>,{" "}
              <code>MANUAL_REVIEW</code>, <code>VERIFIED</code>, <code>FAILED</code>,{" "}
              <code>EXPIRED</code>), <code>utr</code>, and <code>verified_by</code>.
            </p>
          </section>

          {/* 5. Website Checkout SDK */}
          <section id="web-sdk" className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Globe className="w-5 h-5 text-blue-600" /> 5. Website Checkout (`checkout.js`)
            </h2>
            <p className="text-sm text-slate-600">
              Include our universal script on your website and call{" "}
              <code>CDMZonePay.open(&#123; order_id &#125;)</code> to launch the Razorpay-style
              modal:
            </p>
            <pre className="bg-slate-950 text-emerald-300 p-4 rounded-xl text-xs font-mono overflow-x-auto">
{`<script src="https://pg.cdmzone.in/v1/checkout.js"></script>
<button id="payBtn">Pay ₹499</button>

<script>
  document.getElementById("payBtn").onclick = async function () {
    // 1. Call YOUR backend to create the order
    const res = await fetch("/api/create-payment", { method: "POST" });
    const { order_id } = await res.json();

    // 2. Open CDM Zone Razorpay-style Checkout Modal
    CDMZonePay.open({
      order_id: order_id,
      handler: function (result) {
        // UI callback only — verify on your backend before fulfilling!
        window.location.href = "/order-success?id=" + result.order_id;
      },
      onClose: function () {
        console.log("Checkout modal closed");
      }
    });
  };
</script>`}
            </pre>
          </section>

          {/* 6. Mobile Apps */}
          <section id="mobile-apps" className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-blue-600" /> 6. Mobile App Integration
              (Android, iOS, React Native, Flutter)
            </h2>
            <p className="text-sm text-slate-600">
              Mobile apps should request an order from your backend, then either open{" "}
              <code>checkout_url</code> in a WebView / Custom Tab or launch{" "}
              <code>upi_intent_url</code> directly:
            </p>
            <pre className="bg-slate-950 text-slate-100 p-4 rounded-xl text-xs font-mono overflow-x-auto">
{`// React Native Example
import { Linking } from "react-native";
await Linking.openURL(order.upi_intent_url);

// Flutter Example (url_launcher)
await launchUrl(Uri.parse(order["upi_intent_url"]), mode: LaunchMode.externalApplication);

// Native Android (Kotlin)
val intent = Intent(Intent.ACTION_VIEW, Uri.parse(order.upiIntentUrl))
startActivity(intent)`}
            </pre>
          </section>

          {/* 7. Webhooks */}
          <section id="webhooks" className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Webhook className="w-5 h-5 text-blue-600" /> 7. Webhooks &amp; HMAC Verification
            </h2>
            <p className="text-sm text-slate-600">
              Configure your Webhook URL in <strong>Dashboard → API Keys &amp; SDKs</strong>.
              Verify the <code>X-CDMZone-Signature</code> header using your{" "}
              <code>webhook_secret</code> (<code>whsec_...</code>):
            </p>
            <pre className="bg-slate-950 text-cyan-300 p-4 rounded-xl text-xs font-mono overflow-x-auto">
{`import crypto from "node:crypto";

export function verifyWebhook(rawBody, signatureHeader, webhookSecret) {
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(signatureHeader, "utf8")
  );
}`}
            </pre>
          </section>

          {/* 8. Observers */}
          <section id="observers" className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Mail className="w-5 h-5 text-blue-600" /> 8. Read-Only Observers Setup
            </h2>
            <div className="grid md:grid-cols-2 gap-4 text-sm text-slate-700">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Native Android APK
                </div>
                <p className="text-xs text-slate-600">
                  Download <code>cdmzone-observer.apk</code> from your dashboard, generate a
                  Pairing QR, scan it in the app, and grant Read-Only SMS &amp; Notification
                  Listener permissions.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Read-Only Bank Email
                </div>
                <p className="text-xs text-slate-600">
                  Enable 2FA on your Gmail account, create a 16-character App Password, and
                  connect it in <strong>Dashboard → Email &amp; Android APK</strong>. The
                  inbox is opened strictly in IMAP read-only mode.
                </p>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
