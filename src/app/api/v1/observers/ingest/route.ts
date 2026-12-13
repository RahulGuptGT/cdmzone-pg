import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hmacSha256Hex, timingSafeEqualHex } from "@/lib/crypto";
import { parseBankCreditAlert } from "@/lib/upi";
import { dispatchMerchantWebhook } from "@/lib/webhooks";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const deviceId = req.headers.get("x-device-id")?.trim();
    const timestamp = req.headers.get("x-timestamp")?.trim();
    const signature = req.headers.get("x-signature")?.trim();

    if (!deviceId || !timestamp || !signature) {
      return NextResponse.json({ error: "Missing observer auth headers." }, { status: 401 });
    }

    // Reject stale timestamps (> 5 minutes)
    const tsNum = Number(timestamp);
    if (Number.isNaN(tsNum) || Math.abs(Date.now() - tsNum) > 5 * 60 * 1000) {
      return NextResponse.json({ error: "Stale request timestamp." }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: device } = await admin
      .from("observer_devices")
      .select("*")
      .eq("id", deviceId)
      .eq("is_active", true)
      .single();

    if (!device) {
      return NextResponse.json({ error: "Unknown or inactive observer device." }, { status: 401 });
    }

    const expectedSig = hmacSha256Hex(device.device_secret, `${timestamp}.${rawBody}`);
    if (!timingSafeEqualHex(expectedSig, signature)) {
      return NextResponse.json({ error: "Invalid HMAC signature." }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);

    // Update heartbeat
    await admin
      .from("observer_devices")
      .update({
        last_heartbeat_at: new Date().toISOString(),
        app_version: payload.app_version || device.app_version,
      })
      .eq("id", device.id);

    if (payload.type === "heartbeat") {
      return NextResponse.json({ ok: true, heartbeat: true });
    }

    const rawMessage = String(payload.raw_message || "");
    const sender = String(payload.sender || "");
    const source = payload.source === "android_notif" ? "android_notif" : "android_sms";

    const parsed = parseBankCreditAlert(rawMessage);

    let matchedOrderId: string | null = null;

    if (parsed.isCredit && parsed.amountPaise) {
      // Find matching open order for this merchant
      const { data: candidates } = await admin
        .from("payment_orders")
        .select("*")
        .eq("merchant_id", device.merchant_id)
        .eq("payable_amount_paise", parsed.amountPaise)
        .in("status", ["ACTIVE", "PROCESSING", "MANUAL_REVIEW"])
        .order("created_at", { ascending: true })
        .limit(1);

      const matched = candidates?.[0];
      if (matched) {
        matchedOrderId = matched.id;
        const { data: updated } = await admin
          .from("payment_orders")
          .update({
            status: "VERIFIED",
            utr: parsed.utr || matched.utr,
            verified_by: source,
            verified_at: new Date().toISOString(),
          })
          .eq("id", matched.id)
          .select("*")
          .single();

        if (updated) {
          await dispatchMerchantWebhook({
            merchantId: device.merchant_id,
            orderId: matched.id,
            event: "payment.verified",
            orderData: updated,
          });
        }
      }
    }

    await admin.from("bank_observations").insert({
      merchant_id: device.merchant_id,
      source,
      sender,
      raw_message: rawMessage,
      amount_paise: parsed.amountPaise,
      utr: parsed.utr,
      matched_order_id: matchedOrderId,
    });

    return NextResponse.json({
      ok: true,
      parsed,
      matched_order_id: matchedOrderId,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Observer ingest error" },
      { status: 500 }
    );
  }
}
