"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ShieldCheck,
  Copy,
  Check,
  Clock,
  Smartphone,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  FlaskConical,
} from "lucide-react";

interface CheckoutData {
  id: string;
  mode: "live" | "test";
  amount_paise: number;
  payable_amount_paise: number;
  currency: string;
  description: string;
  status: string;
  utr: string | null;
  vpa: string;
  return_url: string | null;
  expires_at: string;
  upi_uri: string;
  upi_intents: {
    gpay: string;
    phonepe: string;
    paytm: string;
    bhim: string;
    cred: string;
    generic: string;
  };
  qr_svg: string;
  merchant: {
    brand_name: string;
    logo_url: string | null;
    primary_color: string;
    support_email: string | null;
    support_phone: string | null;
  };
}

export default function CheckoutPage() {
  const params = useParams<{ orderId: string }>();
  const searchParams = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";

  const [data, setData] = useState<CheckoutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [utrInput, setUtrInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const fetchOrder = useCallback(async () => {
    const res = await fetch(`/api/v1/checkout/${params.orderId}`);
    if (res.ok) {
      const json: CheckoutData = await res.json();
      setData(json);
      const diff = Math.max(
        0,
        Math.floor((new Date(json.expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    }
    setLoading(false);
  }, [params.orderId]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Realtime subscription + polling fallback for instant verification
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`order-${params.orderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "payment_orders",
          filter: `id=eq.${params.orderId}`,
        },
        (payload) => {
          const updated = payload.new as { status: string; utr?: string };
          setData((prev) =>
            prev ? { ...prev, status: updated.status, utr: updated.utr || prev.utr } : prev
          );
          if (updated.status === "VERIFIED" && isEmbed) {
            window.parent.postMessage(
              {
                type: "cdmzone.payment.verified",
                payload: { order_id: params.orderId, utr: updated.utr },
              },
              "*"
            );
          }
        }
      )
      .subscribe();

    const poll = setInterval(() => {
      fetchOrder();
    }, 4000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
    };
  }, [params.orderId, isEmbed, fetchOrder]);

  function copyVpa() {
    if (!data) return;
    navigator.clipboard.writeText(data.vpa);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function submitUtr(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage("");
    const res = await fetch(`/api/v1/checkout/${params.orderId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit_utr", utr: utrInput }),
    });
    const json = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setMessage(json.error || "Failed to submit UTR.");
      return;
    }
    setData((prev) => (prev ? { ...prev, status: "MANUAL_REVIEW", utr: json.utr } : prev));
    if (isEmbed) {
      window.parent.postMessage(
        {
          type: "cdmzone.payment.manual_review",
          payload: { order_id: params.orderId, utr: json.utr },
        },
        "*"
      );
    }
  }

  async function simulateTestSuccess() {
    setSubmitting(true);
    const res = await fetch(`/api/v1/checkout/${params.orderId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "simulate_test" }),
    });
    const json = await res.json();
    setSubmitting(false);
    if (res.ok) {
      setData((prev) => (prev ? { ...prev, status: "VERIFIED", utr: json.utr } : prev));
      if (isEmbed) {
        window.parent.postMessage(
          {
            type: "cdmzone.payment.verified",
            payload: { order_id: params.orderId, utr: json.utr },
          },
          "*"
        );
      }
    }
  }

  function closeCheckout() {
    if (isEmbed) {
      window.parent.postMessage({ type: "cdmzone.payment.closed" }, "*");
    } else if (data?.return_url) {
      window.location.href = data.return_url;
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white rounded-2xl shadow-lg p-6 text-center max-w-sm w-full">
          <XCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <h1 className="font-bold text-lg text-slate-900">Payment Session Not Found</h1>
          <p className="text-sm text-slate-500 mt-1">
            This checkout link is invalid or has been removed.
          </p>
        </div>
      </div>
    );
  }

  const brandColor = data.merchant?.primary_color || "#2563eb";
  const inrAmount = (data.payable_amount_paise / 100).toFixed(2);
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div
      className={`min-h-screen flex items-end sm:items-center justify-center ${
        isEmbed ? "bg-white" : "bg-slate-100 sm:p-4"
      }`}
    >
      <div className="w-full max-w-[440px] bg-white rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden border border-slate-200 min-h-[85vh] sm:min-h-0 flex flex-col justify-between">
        {/* Razorpay-style Brand Header */}
        <div
          className="p-5 text-white relative"
          style={{ backgroundColor: brandColor }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {data.merchant?.logo_url ? (
                <img
                  src={data.merchant.logo_url}
                  alt={data.merchant.brand_name}
                  className="w-11 h-11 rounded-xl bg-white object-contain p-1 shadow"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center font-bold text-lg">
                  {data.merchant?.brand_name?.slice(0, 2).toUpperCase() || "CZ"}
                </div>
              )}
              <div>
                <h1 className="font-bold text-base leading-tight">
                  {data.merchant?.brand_name || "CDM Zone Merchant"}
                </h1>
                <p className="text-xs text-white/80 truncate max-w-[200px]">
                  {data.description}
                </p>
              </div>
            </div>

            <button
              onClick={closeCheckout}
              aria-label="Close checkout"
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-4 flex items-end justify-between">
            <div>
              <span className="text-xs uppercase tracking-wider text-white/75">
                Amount Payable
              </span>
              <div className="text-2xl font-extrabold">₹{inrAmount}</div>
            </div>
            <div className="flex items-center gap-1.5 text-xs bg-black/20 px-2.5 py-1 rounded-full">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {mins}:{secs}
              </span>
            </div>
          </div>

          {data.mode === "test" && (
            <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-400 text-slate-950 px-2 py-0.5 rounded">
              <FlaskConical className="w-3 h-3" /> TEST MODE
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5">
          {data.status === "VERIFIED" ? (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
              <h2 className="text-xl font-bold text-slate-900">Payment Successful!</h2>
              <p className="text-sm text-slate-600">
                ₹{inrAmount} verified {data.utr ? `(UTR: ${data.utr})` : ""}.
              </p>
              {data.return_url && !isEmbed && (
                <a
                  href={`${data.return_url}?order_id=${data.id}&status=VERIFIED`}
                  className="inline-block mt-3 px-5 py-2.5 rounded-xl text-white text-sm font-semibold"
                  style={{ backgroundColor: brandColor }}
                >
                  Continue to Merchant
                </a>
              )}
            </div>
          ) : data.status === "MANUAL_REVIEW" ? (
            <div className="text-center py-8 space-y-3">
              <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">Verifying Your Payment</h2>
              <p className="text-sm text-slate-600">
                UTR <strong>{data.utr}</strong> submitted. Waiting for bank credit
                confirmation.
              </p>
            </div>
          ) : data.status === "EXPIRED" || data.status === "CANCELLED" ? (
            <div className="text-center py-8 space-y-3">
              <XCircle className="w-14 h-14 text-rose-500 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">
                Session {data.status === "EXPIRED" ? "Expired" : "Cancelled"}
              </h2>
              <p className="text-sm text-slate-500">
                Please initiate a new payment from the merchant website/app.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Scan QR */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col items-center">
                <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
                  Scan QR with any UPI App
                </p>
                <div
                  className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm"
                  dangerouslySetInnerHTML={{ __html: data.qr_svg }}
                />
                <div className="mt-3 flex items-center gap-2 text-xs text-slate-600 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                  <span className="font-mono">{data.vpa}</span>
                  <button
                    onClick={copyVpa}
                    className="text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              {/* 1-Tap UPI App Deep Links */}
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5" /> Or pay directly using UPI App
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: "GPay", href: data.upi_intents.gpay },
                    { label: "PhonePe", href: data.upi_intents.phonepe },
                    { label: "Paytm", href: data.upi_intents.paytm },
                    { label: "Other", href: data.upi_intents.generic },
                  ].map((app) => (
                    <a
                      key={app.label}
                      href={app.href}
                      className="py-2 px-2 text-center rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50 text-xs font-semibold text-slate-700 transition"
                    >
                      {app.label}
                    </a>
                  ))}
                </div>
              </div>

              {/* UTR Fallback */}
              <form onSubmit={submitUtr} className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Already paid? Enter 12-digit UTR / Ref No for instant check:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value)}
                    placeholder="e.g. 432198765432"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-60"
                    style={{ backgroundColor: brandColor }}
                  >
                    {submitting ? "..." : "Verify"}
                  </button>
                </div>
                {message && <p className="text-xs text-red-600 mt-1">{message}</p>}
              </form>

              {data.mode === "test" && (
                <button
                  onClick={simulateTestSuccess}
                  disabled={submitting}
                  className="w-full py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold transition"
                >
                  Simulate Successful Test Payment
                </button>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Secured by CDM Zone PG
            </span>
            <span>Order: {data.id.slice(0, 12)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
