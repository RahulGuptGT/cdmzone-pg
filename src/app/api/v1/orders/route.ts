import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateOrderId, sha256Hex } from "@/lib/crypto";
import { buildUpiUri } from "@/lib/upi";

async function authenticateApiKey(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const secretKey = bearer || req.headers.get("x-api-key")?.trim();

  if (!secretKey) return null;

  const admin = createAdminClient();
  const keyHash = sha256Hex(secretKey);
  const { data: keyRow } = await admin
    .from("merchant_api_keys")
    .select("id, merchant_id, mode, is_active")
    .eq("secret_key_hash", keyHash)
    .eq("is_active", true)
    .single();

  if (!keyRow) return null;

  await admin
    .from("merchant_api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", keyRow.id);

  return keyRow;
}

export async function POST(req: NextRequest) {
  try {
    const keyRow = await authenticateApiKey(req);
    if (!keyRow) {
      return NextResponse.json({ error: "Invalid or missing API secret key." }, { status: 401 });
    }

    const body = await req.json();
    const amountPaise = Number(body.amount_paise ?? (body.amount ? Math.round(Number(body.amount) * 100) : 0));

    if (!Number.isInteger(amountPaise) || amountPaise < 100) {
      return NextResponse.json(
        { error: "amount_paise must be an integer >= 100 (₹1.00)." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const idempotencyKey = req.headers.get("idempotency-key")?.trim() || null;

    if (idempotencyKey) {
      const { data: existingOrder } = await admin
        .from("payment_orders")
        .select("*")
        .eq("merchant_id", keyRow.merchant_id)
        .eq("idempotency_key", idempotencyKey)
        .single();

      if (existingOrder) {
        const upiIntentUrl = buildUpiUri({
          vpa: existingOrder.vpa_used || "test@cdmzone",
          payeeName: existingOrder.payee_name || "Merchant",
          amountPaise: existingOrder.payable_amount_paise,
          orderId: existingOrder.id,
          note: existingOrder.description || "Order Payment",
        });
        const appOrigin =
          process.env.NEXT_PUBLIC_APP_URL ||
          `${req.nextUrl.protocol}//${req.nextUrl.host}`;
        return NextResponse.json({
          id: existingOrder.id,
          mode: existingOrder.mode,
          amount_paise: existingOrder.amount_paise,
          payable_amount_paise: existingOrder.payable_amount_paise,
          currency: existingOrder.currency,
          status: existingOrder.status,
          vpa: existingOrder.vpa_used,
          upi_intent_url: upiIntentUrl,
          checkout_url: `${appOrigin}/pay/${existingOrder.id}`,
          expires_at: existingOrder.expires_at,
          idempotent_replay: true,
        });
      }
    }

    const { data: merchant } = await admin
      .from("merchants")
      .select("id, brand_name, status")
      .eq("id", keyRow.merchant_id)
      .single();

    if (!merchant || merchant.status !== "active") {
      return NextResponse.json({ error: "Merchant account is not active." }, { status: 403 });
    }

    // Pick primary or active VPA
    const { data: vpas } = await admin
      .from("merchant_vpas")
      .select("vpa, payee_name, is_primary")
      .eq("merchant_id", merchant.id)
      .eq("is_active", true)
      .order("is_primary", { ascending: false });

    const selectedVpa = vpas?.[0];
    if (!selectedVpa && keyRow.mode === "live") {
      return NextResponse.json(
        { error: "No active UPI ID (VPA) configured in merchant dashboard." },
        { status: 400 }
      );
    }

    const vpaToUse = selectedVpa?.vpa || "test@cdmzone";
    const payeeName = selectedVpa?.payee_name || merchant.brand_name;

    // Unique paise offset to avoid concurrent amount collisions on same VPA
    const { data: openOrders } = await admin
      .from("payment_orders")
      .select("payable_amount_paise")
      .eq("merchant_id", merchant.id)
      .in("status", ["CREATED", "ACTIVE", "PROCESSING"])
      .gte("payable_amount_paise", amountPaise)
      .lte("payable_amount_paise", amountPaise + 99);

    const usedAmounts = new Set((openOrders || []).map((o) => Number(o.payable_amount_paise)));
    let payableAmountPaise = amountPaise;
    while (usedAmounts.has(payableAmountPaise) && payableAmountPaise < amountPaise + 99) {
      payableAmountPaise += 1;
    }

    const orderId = generateOrderId();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 min window

    const { data: order, error: insertError } = await admin
      .from("payment_orders")
      .insert({
        id: orderId,
        merchant_id: merchant.id,
        external_order_id: body.external_order_id || body.receipt || null,
        mode: keyRow.mode,
        amount_paise: amountPaise,
        payable_amount_paise: payableAmountPaise,
        currency: "INR",
        vpa_used: vpaToUse,
        payee_name: payeeName,
        description: body.description || "Order Payment",
        customer_name: body.customer?.name || null,
        customer_email: body.customer?.email || null,
        customer_phone: body.customer?.phone || null,
        return_url: body.return_url || null,
        status: "ACTIVE",
        idempotency_key: idempotencyKey,
        metadata: body.metadata || {},
        expires_at: expiresAt,
      })
      .select("*")
      .single();

    if (insertError || !order) {
      return NextResponse.json({ error: insertError?.message || "Failed to create order." }, { status: 500 });
    }

    const upiIntentUrl = buildUpiUri({
      vpa: vpaToUse,
      payeeName,
      amountPaise: payableAmountPaise,
      orderId,
      note: body.description || `Pay ${merchant.brand_name}`,
    });

    const appOrigin =
      process.env.NEXT_PUBLIC_APP_URL ||
      `${req.nextUrl.protocol}//${req.nextUrl.host}`;

    return NextResponse.json({
      id: order.id,
      mode: order.mode,
      amount_paise: order.amount_paise,
      payable_amount_paise: order.payable_amount_paise,
      currency: order.currency,
      status: order.status,
      vpa: vpaToUse,
      upi_intent_url: upiIntentUrl,
      checkout_url: `${appOrigin}/pay/${order.id}`,
      expires_at: order.expires_at,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const keyRow = await authenticateApiKey(req);
  if (!keyRow) {
    return NextResponse.json({ error: "Invalid or missing API secret key." }, { status: 401 });
  }

  const orderId = req.nextUrl.searchParams.get("id");
  if (!orderId) {
    return NextResponse.json({ error: "Missing order id query param." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("payment_orders")
    .select("*")
    .eq("id", orderId)
    .eq("merchant_id", keyRow.merchant_id)
    .single();

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json(order);
}
