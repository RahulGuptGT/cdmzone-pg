"use client";

import { useState } from "react";
import Script from "next/script";
import { Play, Loader2 } from "lucide-react";

declare global {
  interface Window {
    CDMZonePay?: {
      open: (options: {
        order_id: string;
        handler?: (res: unknown) => void;
        onClose?: () => void;
      }) => void;
    };
  }
}

export function LiveDemoButton() {
  const [loading, setLoading] = useState(false);

  async function launchDemo() {
    setLoading(true);
    try {
      const res = await fetch("/api/demo-order", { method: "POST" });
      const json = await res.json();
      if (res.ok && json.order_id && window.CDMZonePay) {
        window.CDMZonePay.open({
          order_id: json.order_id,
        });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Script src="/v1/checkout.js" strategy="afterInteractive" />
      <button
        type="button"
        onClick={launchDemo}
        disabled={loading}
        className="px-6 py-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 font-semibold text-sm flex items-center gap-2 transition disabled:opacity-60"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
        Try Live Test Checkout
      </button>
    </>
  );
}
