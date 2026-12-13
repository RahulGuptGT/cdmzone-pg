"use client";

import { useState, useEffect } from "react";
import QRCode from "qrcode";
import { ShieldCheck, Lock, Clock, CheckCircle2, ArrowRight, RotateCcw } from "lucide-react";

export function InteractiveHeroCheckout() {
  const [step, setStep] = useState<"cart" | "qr" | "paid">("cart");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [secs, setSecs] = useState(298);

  useEffect(() => {
    QRCode.toDataURL(
      "upi://pay?pa=demo@cdmzone&pn=CDM%20Zone%20Store&am=1499.00&cu=INR&tr=ORD_DEMO_91",
      { width: 180, margin: 1 }
    ).then(setQrDataUrl);
  }, []);

  useEffect(() => {
    if (step !== "qr") return;
    const t = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [step]);

  const mins = String(Math.floor(secs / 60)).padStart(2, "0");
  const rem = String(secs % 60).padStart(2, "0");

  return (
    <div className="bg-[#fefdfb] rounded-2xl border border-stone-200 shadow-2xl overflow-hidden max-w-md mx-auto w-full">
      {/* Browser Top Bar */}
      <div className="px-4 py-2.5 bg-stone-100 border-b border-stone-200 flex items-center justify-between text-xs text-stone-500">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
        </div>
        <div className="flex items-center gap-1 font-mono text-[11px] text-stone-600">
          <Lock className="w-3 h-3 text-emerald-600" /> merchant-store.in/checkout
        </div>
        <div className="w-8" />
      </div>

      {step === "cart" && (
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Order Summary
            </span>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              0% Fee
            </span>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between items-center py-2 border-b border-stone-100">
              <div>
                <div className="font-semibold text-slate-900">Pro Membership Batch</div>
                <div className="text-xs text-stone-500">Instant Access • 1 Year</div>
              </div>
              <span className="font-semibold text-slate-900">₹1,199.00</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-stone-100">
              <div>
                <div className="font-semibold text-slate-900">Mock Test Bundle</div>
                <div className="text-xs text-stone-500">PDF + Live Doubt Portal</div>
              </div>
              <span className="font-semibold text-slate-900">₹300.00</span>
            </div>
          </div>

          <div className="flex justify-between items-center pt-1">
            <span className="text-sm font-semibold text-stone-600">Total Payable</span>
            <span className="text-2xl font-extrabold text-slate-900">₹1,499.00</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setSecs(298);
              setStep("qr");
            }}
            className="w-full py-3 rounded-xl bg-[#2d60d3] hover:bg-[#224fae] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 transition"
          >
            Proceed to Pay <ArrowRight className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Secured by CDM Zone Dynamic QR
          </div>
        </div>
      )}

      {step === "qr" && (
        <div className="p-6 text-center space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-stone-500">ORD_8F2K91</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-semibold border border-amber-200">
              <Clock className="w-3 h-3" /> {mins}:{rem}
            </span>
          </div>

          <div>
            <div className="text-xs text-stone-500">Amount Locked</div>
            <div className="text-2xl font-extrabold text-slate-900">₹1,499.00</div>
          </div>

          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt="Demo UPI QR"
              className="mx-auto rounded-xl border border-stone-200 p-2 bg-white shadow-xs"
            />
          )}

          <p className="text-xs text-stone-500">
            Scan with GPay, PhonePe, Paytm, or BHIM
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep("paid")}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
            >
              Simulate Payment
            </button>
            <button
              type="button"
              onClick={() => setStep("cart")}
              className="px-3 py-2.5 rounded-xl border border-stone-200 text-stone-600 text-xs font-semibold hover:bg-stone-50"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {step === "paid" && (
        <div className="p-8 text-center space-y-4">
          <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto animate-rzp-pop" />
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Payment Verified!</h3>
            <p className="text-xs text-stone-500 mt-1">
              ₹1,499.00 settled directly to merchant bank • Webhook fired in &lt;2s
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStep("cart")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2d60d3] hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Interactive Demo
          </button>
        </div>
      )}
    </div>
  );
}
