"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CHECKOUT_THEMES, type CheckoutThemeId } from "@/lib/checkout-themes";
import {
  ShieldCheck,
  Copy,
  Check,
  Clock,
  QrCode,
  CreditCard,
  Landmark,
  Wallet,
  CalendarClock,
  Smartphone,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  XCircle,
  Loader2,
  X,
  FlaskConical,
} from "lucide-react";

type MethodId = "upi_qr" | "upi_intent" | "card" | "netbanking" | "wallet" | "paylater";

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
  qr_svg: string;
  merchant: {
    brand_name: string;
    logo_url: string | null;
    primary_color: string;
    checkout_theme?: string;
    enabled_upi_apps?: Record<string, boolean>;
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
  const [refreshing, setRefreshing] = useState(false);
  const [openMethod, setOpenMethod] = useState<MethodId>("upi_qr");
  const [copied, setCopied] = useState(false);
  const [utrInput, setUtrInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const notifiedRef = useRef(false);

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
    setRefreshing(false);
  }, [params.orderId]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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
  }, [params.orderId, fetchOrder]);

  // Unified VERIFIED handler: works whether verified via Realtime, 4s polling, or test simulator
  useEffect(() => {
    if (data?.status !== "VERIFIED") return;

    if (!notifiedRef.current) {
      notifiedRef.current = true;
      if (isEmbed) {
        window.parent.postMessage(
          {
            type: "cdmzone.payment.verified",
            payload: {
              order_id: data.id,
              utr: data.utr,
              status: "VERIFIED",
              return_url: data.return_url,
            },
          },
          "*"
        );
      }
    }

    if (data.return_url && !isEmbed) {
      const t = setTimeout(() => {
        try {
          const url = new URL(data.return_url!);
          url.searchParams.set("order_id", data.id);
          url.searchParams.set("status", "VERIFIED");
          if (data.utr) url.searchParams.set("utr", data.utr);
          window.location.href = url.toString();
        } catch {
          window.location.href = data.return_url!;
        }
      }, 2200);
      return () => clearTimeout(t);
    }
  }, [data?.status, data?.return_url, data?.id, data?.utr, isEmbed]);

  function copyVpa() {
    if (!data) return;
    navigator.clipboard.writeText(data.vpa);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function renderQrPngBlob(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!data?.qr_svg) return resolve(null);
      const svgBlob = new Blob([data.qr_svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 600;
        canvas.height = 660;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, 600, 660);
          ctx.drawImage(img, 40, 24, 520, 520);
          ctx.fillStyle = "#0f172a";
          ctx.font = "bold 24px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(
            `Pay ₹${(data.payable_amount_paise / 100).toFixed(2)} • ${data.merchant?.brand_name || "CDM Zone"}`,
            300,
            585
          );
          ctx.fillStyle = "#64748b";
          ctx.font = "16px monospace";
          ctx.fillText(data.vpa, 300, 620);
          canvas.toBlob((blob) => {
            URL.revokeObjectURL(url);
            resolve(blob);
          }, "image/png");
        } else {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }

  async function downloadQrPng() {
    const blob = await renderQrPngBlob();
    if (!blob || !data) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `upi-qr-${data.id}.png`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function shareQrToUpiApp(appName = "UPI App") {
    const blob = await renderQrPngBlob();
    if (!blob || !data) return;
    const file = new File([blob], `upi-qr-${data.id}.png`, { type: "image/png" });
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          files: [file],
          title: `Pay ₹${(data.payable_amount_paise / 100).toFixed(2)} via ${appName}`,
          text: `Select ${appName} to scan & pay`,
        });
        return;
      } catch {
        // User cancelled or share not permitted; fall back to download
      }
    }
    await downloadQrPng();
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
  const themeId = (data.merchant?.checkout_theme || "classic_blue") as CheckoutThemeId;
  const theme = CHECKOUT_THEMES[themeId] || CHECKOUT_THEMES.classic_blue;
  const inrAmount = (data.payable_amount_paise / 100).toFixed(2);
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const comingSoonMethods: Array<{
    id: MethodId;
    title: string;
    subtitle: string;
    icon: typeof CreditCard;
  }> = [
    {
      id: "card",
      title: "Pay Via Card",
      subtitle:
        "Credit & Debit Cards — Coming Soon. Please use UPI QR Code for instant zero-fee payment.",
      icon: CreditCard,
    },
    {
      id: "netbanking",
      title: "Netbanking",
      subtitle:
        "All Indian Banks Netbanking — Coming Soon. Please use UPI QR Code for instant payment.",
      icon: Landmark,
    },
    {
      id: "wallet",
      title: "Wallet (Paytm / PhonePe)",
      subtitle:
        "Wallets — Coming Soon. Please use UPI QR Code for instant payment.",
      icon: Wallet,
    },
    {
      id: "paylater",
      title: "Pay Later",
      subtitle:
        "Buy Now Pay Later — Coming Soon. Please use UPI QR Code for instant payment.",
      icon: CalendarClock,
    },
  ];

  return (
    <div
      className={`min-h-screen flex items-end sm:items-center justify-center ${
        isEmbed ? "bg-white" : "bg-slate-100 sm:p-4"
      }`}
    >
      <div
        className={`w-full max-w-[440px] ${theme.containerClass} rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-slate-200 min-h-[88vh] sm:min-h-0 flex flex-col`}
      >
        {/* Razorpay-style Brand Header + Price Summary Card */}
        <div
          className={`p-5 pb-4 ${theme.headerClass}`}
          style={theme.usePrimaryColor ? { backgroundColor: brandColor } : undefined}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3 min-w-0">
              {data.merchant?.logo_url ? (
                <img
                  src={data.merchant.logo_url}
                  alt={data.merchant.brand_name}
                  className="w-10 h-10 rounded-xl bg-white object-contain p-1 shadow shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center font-bold text-base shrink-0">
                  {data.merchant?.brand_name?.slice(0, 2).toUpperCase() || "CZ"}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="font-bold text-base leading-tight truncate">
                  {data.merchant?.brand_name || "CDM Zone Merchant"}
                </h1>
                <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-medium">
                  <ShieldCheck className="w-3 h-3 text-emerald-300" />
                  Trusted Checkout
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1 text-xs bg-black/20 px-2.5 py-1 rounded-full">
                <Clock className="w-3 h-3" />
                <span>
                  {mins}:{secs}
                </span>
              </div>
              <button
                onClick={closeCheckout}
                aria-label="Close checkout"
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* White Price Summary Card (like Razorpay / screenshot) */}
          <div className="bg-white text-slate-900 rounded-xl p-3.5 shadow-md flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 truncate">
                {data.description || "Price Summary"}
              </div>
              <div className="text-2xl font-extrabold tracking-tight">₹{inrAmount}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] font-mono text-slate-400">
                {data.id.slice(0, 14)}
              </div>
              {data.mode === "test" && (
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                  <FlaskConical className="w-2.5 h-2.5" /> TEST MODE
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Main Body */}
        <div className="p-4 flex-1 overflow-y-auto space-y-3">
          {data.status === "VERIFIED" ? (
            /* Razorpay-style Animated Success Screen */
            <div className="bg-white rounded-2xl border border-emerald-100 p-6 text-center space-y-4 shadow-sm my-4">
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-emerald-400/30 animate-rzp-ring" />
                <div className="w-16 h-16 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/30 animate-rzp-pop">
                  <svg
                    className="w-9 h-9 text-white"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 13l4 4L19 7" className="animate-rzp-check" />
                  </svg>
                </div>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Payment Successful!</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Paid <strong className="text-slate-900">₹{inrAmount}</strong> to{" "}
                  {data.merchant?.brand_name}
                </p>
              </div>

              <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 space-y-1 border border-slate-100">
                <div className="flex justify-between">
                  <span>Order ID</span>
                  <span className="font-mono text-slate-900">{data.id}</span>
                </div>
                {data.utr && (
                  <div className="flex justify-between">
                    <span>UPI Ref / UTR</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {data.utr}
                    </span>
                  </div>
                )}
              </div>

              {data.return_url && !isEmbed && (
                <a
                  href={`${data.return_url}?order_id=${data.id}&status=VERIFIED`}
                  className="inline-block w-full py-2.5 rounded-xl text-white text-sm font-semibold shadow"
                  style={{ backgroundColor: brandColor }}
                >
                  Continue to Merchant →
                </a>
              )}
            </div>
          ) : data.status === "MANUAL_REVIEW" ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3 my-4">
              <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">Verifying Your Payment</h2>
              <p className="text-sm text-slate-600">
                UTR <strong className="font-mono">{data.utr}</strong> submitted. Waiting for
                bank credit confirmation.
              </p>
            </div>
          ) : data.status === "EXPIRED" || data.status === "CANCELLED" ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3 my-4">
              <XCircle className="w-14 h-14 text-rose-500 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">
                Session {data.status === "EXPIRED" ? "Expired" : "Cancelled"}
              </h2>
              <p className="text-sm text-slate-500">
                Please initiate a new payment from the merchant website or app.
              </p>
            </div>
          ) : (
            <>
              <div className="text-xs font-semibold text-slate-500 px-1">
                All Payment Options
              </div>

              {/* Accordion Card */}
              <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-xs">
                {/* 1. ACTIVE: Pay with UPI QR */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenMethod("upi_qr")}
                    className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50/70 transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <QrCode className="w-4 h-4" />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-slate-900">
                          Pay with UPI QR
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                          Recommended
                        </span>
                      </div>
                    </div>
                    {openMethod === "upi_qr" ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </button>

                  {openMethod === "upi_qr" && (
                    <div className="px-4 pb-4 pt-1 space-y-3.5 bg-slate-50/50 border-t border-slate-100">
                      <div className="flex flex-col items-center pt-2">
                        <div
                          className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs"
                          dangerouslySetInnerHTML={{ __html: data.qr_svg }}
                        />
                        <p className="text-[11px] text-slate-500 mt-2 text-center">
                          Scan with GPay, PhonePe, Paytm, BHIM or any UPI App
                        </p>

                        {(() => {
                          const enabled = data.merchant?.enabled_upi_apps || {
                            gpay: true,
                            paytm: true,
                            fampay: true,
                            bhim: true,
                            phonepe: false,
                            mobikwik: false,
                          };
                          const visibleApps = [
                            { id: "gpay", name: "GPay", icon: "/icons/gpay.png" },
                            { id: "paytm", name: "Paytm", icon: "/icons/paytm.png" },
                            { id: "fampay", name: "FamPay", icon: "/icons/fampay.svg" },
                            { id: "bhim", name: "BHIM", icon: "/icons/bhim.png" },
                            { id: "phonepe", name: "PhonePe", icon: "/icons/phonepe.png" },
                            { id: "mobikwik", name: "MobiKwik", icon: "/icons/mobikwik.svg" },
                          ].filter((app) => enabled[app.id]);

                          if (visibleApps.length === 0) return null;
                          return (
                            <div className="w-full mt-3 pt-2.5 border-t border-slate-200/70">
                              <div className="text-[11px] font-semibold text-slate-500 mb-2 flex items-center justify-center gap-1">
                                <Smartphone className="w-3.5 h-3.5 text-blue-600" />
                                Pay via UPI App
                              </div>
                              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                {visibleApps.map((app) => (
                                  <button
                                    key={app.id}
                                    type="button"
                                    onClick={() => shareQrToUpiApp(app.name)}
                                    className="py-2.5 px-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-500 hover:bg-blue-50/60 text-xs font-bold text-slate-800 flex flex-col items-center justify-center gap-1.5 shadow-2xs transition active:scale-95"
                                  >
                                    <img
                                      src={app.icon}
                                      alt={app.name}
                                      className="w-7 h-7 object-contain rounded-md"
                                    />
                                    <span>{app.name}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={downloadQrPng}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 shadow-2xs"
                          >
                            <Download className="w-3.5 h-3.5 text-blue-600" />
                            Save QR Image
                          </button>

                          <button
                            type="button"
                            onClick={copyVpa}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-mono text-slate-700 flex items-center gap-1.5 shadow-2xs"
                          >
                            <span>{data.vpa}</span>
                            {copied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-blue-600" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* UTR Fallback */}
                      <form onSubmit={submitUtr} className="pt-2 border-t border-slate-200/70">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                          Already paid? Enter 12-digit UTR / Ref No:
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={utrInput}
                            onChange={(e) => setUtrInput(e.target.value)}
                            placeholder="e.g. 432198765432"
                            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="submit"
                            disabled={submitting}
                            className="px-4 py-2 rounded-lg text-white text-xs font-semibold shrink-0 disabled:opacity-60"
                            style={{ backgroundColor: brandColor }}
                          >
                            {submitting ? "..." : "Verify"}
                          </button>
                        </div>
                        {message && <p className="text-xs text-red-600 mt-1">{message}</p>}
                      </form>

                      {data.mode === "test" && (
                        <button
                          type="button"
                          onClick={simulateTestSuccess}
                          disabled={submitting}
                          className="w-full py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold transition"
                        >
                          Simulate Successful Test Payment
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* 2..6: Coming Soon Payment Options (like Razorpay / screenshot) */}
                {comingSoonMethods.map((m) => {
                  const isOpen = openMethod === m.id;
                  const Icon = m.icon;
                  return (
                    <div key={m.id}>
                      <button
                        type="button"
                        onClick={() => setOpenMethod(isOpen ? "upi_qr" : m.id)}
                        className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50/70 transition"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-slate-800">
                              {m.title}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold">
                              Coming Soon
                            </span>
                          </div>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="px-4 pb-4 pt-1 bg-slate-50/60 text-xs text-slate-600 space-y-2.5 border-t border-slate-100">
                          <p className="leading-relaxed pt-1">{m.subtitle}</p>
                          <button
                            type="button"
                            onClick={() => setOpenMethod("upi_qr")}
                            className="font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                          >
                            Show UPI QR Code →
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Secured by CDM Zone PG
          </span>
          <button
            type="button"
            onClick={() => {
              setRefreshing(true);
              fetchOrder();
            }}
            className="font-semibold text-blue-600 hover:underline flex items-center gap-1"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
            Refresh Status
          </button>
        </div>
      </div>
    </div>
  );
}
