import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    `${req.nextUrl.protocol}//${req.nextUrl.host}`;

  const script = `
(function (global) {
  "use strict";
  if (global.CDMZonePay) return;

  var GATEWAY_ORIGIN = ${JSON.stringify(origin)};

  function openCheckout(options) {
    if (!options || !options.order_id) {
      console.error("[CDMZonePay] order_id is required.");
      return;
    }

    var existing = document.getElementById("cdmzone-pg-backdrop");
    if (existing) existing.remove();

    var isMobile = window.innerWidth < 640;
    var backdrop = document.createElement("div");
    backdrop.id = "cdmzone-pg-backdrop";
    backdrop.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,0.65);" +
      "backdrop-filter:blur(6px);display:flex;justify-content:center;" +
      (isMobile ? "align-items:flex-end;padding:0;" : "align-items:center;padding:16px;");

    var frameWrap = document.createElement("div");
    frameWrap.style.cssText =
      "width:100%;max-width:440px;background:#fff;overflow:hidden;box-shadow:0 25px 60px rgba(0,0,0,0.35);position:relative;" +
      (isMobile
        ? "height:90vh;border-radius:20px 20px 0 0;"
        : "height:min(680px,92vh);border-radius:20px;");

    var iframe = document.createElement("iframe");
    iframe.src = GATEWAY_ORIGIN + "/pay/" + encodeURIComponent(options.order_id) + "?embed=1";
    iframe.style.cssText = "width:100%;height:100%;border:none;";
    iframe.allow = "clipboard-write; payment";

    frameWrap.appendChild(iframe);
    backdrop.appendChild(frameWrap);
    document.body.appendChild(backdrop);

    function cleanup() {
      window.removeEventListener("message", onMessage);
      backdrop.remove();
    }

    function onMessage(event) {
      if (event.origin !== GATEWAY_ORIGIN) return;
      var msg = event.data || {};
      if (msg.type === "cdmzone.payment.verified") {
        if (typeof options.handler === "function") options.handler(msg.payload);
        if (typeof options.onSuccess === "function") options.onSuccess(msg.payload);
        setTimeout(function () {
          cleanup();
          var targetUrl = options.successUrl || (msg.payload && msg.payload.return_url);
          if (targetUrl && typeof options.handler !== "function" && typeof options.onSuccess !== "function") {
            global.location.href = targetUrl;
          }
        }, 1500);
      } else if (msg.type === "cdmzone.payment.manual_review") {
        if (typeof options.onManualReview === "function") options.onManualReview(msg.payload);
      } else if (msg.type === "cdmzone.payment.closed") {
        cleanup();
        if (typeof options.onClose === "function") options.onClose();
      }
    }

    window.addEventListener("message", onMessage);
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) {
        cleanup();
        if (typeof options.onClose === "function") options.onClose();
      }
    });
  }

  global.CDMZonePay = { open: openCheckout };
})(window);
`;

  return new NextResponse(script, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
