import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUpiAppIntentLinks, buildUpiUri } from "@/lib/upi";
import { dispatchMerchantWebhook } from "@/lib/webhooks";
import { syncEmailIfDue } from "@/lib/email-observer";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("payment_orders")
    .select("*, merchants(brand_name, logo_url, primary_color, checkout_theme, enabled_upi_apps, support_email, support_phone)")
    .eq("id", orderId)
    .single();

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  // Auto-expire if past expires_at and still open
  if (
    ["CREATED", "ACTIVE", "PROCESSING"].includes(order.status) &&
    new Date(order.expires_at).getTime() < Date.now()
  ) {
    await admin
      .from("payment_orders")
      .update({ status: "EXPIRED" })
      .eq("id", order.id);
    order.status = "EXPIRED";
  }

  // Automatically sync merchant's read-only email observer every ~6s while order is open
  if (["ACTIVE", "PROCESSING", "MANUAL_REVIEW"].includes(order.status)) {
    try {
      const syncRes = await syncEmailIfDue(order.merchant_id, 6000);
      if (syncRes && syncRes.matched > 0) {
        const { data: refreshed } = await admin
          .from("payment_orders")
          .select("status, utr")
          .eq("id", order.id)
          .single();
        if (refreshed) {
          order.status = refreshed.status;
          order.utr = refreshed.utr;
        }
      }
    } catch {
      // Non-fatal: continue returning checkout state
    }
  }

  const upiUri = buildUpiUri({
    vpa: order.vpa_used || "pay@cdmzone",
    payeeName: order.payee_name || order.merchants?.brand_name || "CDM Zone Merchant",
    amountPaise: order.payable_amount_paise,
    orderId: order.id,
    note: order.description || `Order ${order.id}`,
  });

  const qrSvg = await QRCode.toString(upiUri, {
    type: "svg",
    margin: 1,
    width: 240,
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  return NextResponse.json({
    id: order.id,
    mode: order.mode,
    amount_paise: order.amount_paise,
    payable_amount_paise: order.payable_amount_paise,
    currency: order.currency,
    description: order.description,
    status: order.status,
    utr: order.utr,
    vpa: order.vpa_used,
    return_url: order.return_url,
    expires_at: order.expires_at,
    upi_uri: upiUri,
    upi_intents: buildUpiAppIntentLinks(upiUri),
    qr_svg: qrSvg,
    merchant: order.merchants,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  const body = await req.json();
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("payment_orders")
    .select("*")
    .eq("id", orderId)
    .single();

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  if (body.action === "submit_utr") {
    const utr = String(body.utr || "").replace(/\D/g, "");
    if (utr.length < 10 || utr.length > 22) {
      return NextResponse.json(
        { error: "Please enter a valid 12-digit UPI UTR / Reference number." },
        { status: 400 }
      );
    }

    if (!["ACTIVE", "PROCESSING", "CREATED"].includes(order.status)) {
      return NextResponse.json({ error: "Order is no longer open for UTR submission." }, { status: 409 });
    }

    const { data: updated } = await admin
      .from("payment_orders")
      .update({ status: "MANUAL_REVIEW", utr })
      .eq("id", order.id)
      .select("*")
      .single();

    await dispatchMerchantWebhook({
      merchantId: order.merchant_id,
      orderId: order.id,
      event: "payment.manual_review",
      orderData: updated,
    });

    return NextResponse.json({ status: "MANUAL_REVIEW", utr });
  }

  if (body.action === "simulate_test") {
    if (order.mode !== "test") {
      return NextResponse.json({ error: "Simulation is only allowed in test mode." }, { status: 403 });
    }

    const simulatedUtr = `TEST${Date.now().toString().slice(-8)}`;
    const { data: updated } = await admin
      .from("payment_orders")
      .update({
        status: "VERIFIED",
        utr: simulatedUtr,
        verified_by: "test_simulator",
        verified_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .select("*")
      .single();

    await dispatchMerchantWebhook({
      merchantId: order.merchant_id,
      orderId: order.id,
      event: "payment.verified",
      orderData: updated,
    });

    return NextResponse.json({ status: "VERIFIED", utr: simulatedUtr });
  }

  if (body.action === "cancel") {
    if (["ACTIVE", "CREATED"].includes(order.status)) {
      await admin.from("payment_orders").update({ status: "CANCELLED" }).eq("id", order.id);
      return NextResponse.json({ status: "CANCELLED" });
    }
    return NextResponse.json({ error: "Order is already closed." }, { status: 409 });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
