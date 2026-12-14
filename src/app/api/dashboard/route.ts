import { NextRequest, NextResponse } from "next/server";
import { getOrProvisionMerchant } from "@/lib/merchant-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateApiKeyPair, generateDeviceSecret, generateOrderId } from "@/lib/crypto";
import { dispatchMerchantWebhook } from "@/lib/webhooks";

export async function GET() {
  const { merchant } = await getOrProvisionMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();

  const [keysRes, vpasRes, devicesRes, emailsRes, ordersRes, obsRes, webhooksRes] =
    await Promise.all([
      admin
        .from("merchant_api_keys")
        .select("id, name, mode, public_key, secret_key_prefix, webhook_url, webhook_secret, is_active, last_used_at, created_at")
        .eq("merchant_id", merchant.id)
        .order("created_at", { ascending: false }),
      admin
        .from("merchant_vpas")
        .select("*")
        .eq("merchant_id", merchant.id)
        .order("is_primary", { ascending: false }),
      admin
        .from("observer_devices")
        .select("id, device_name, device_identifier, app_version, is_active, last_heartbeat_at, created_at")
        .eq("merchant_id", merchant.id)
        .order("created_at", { ascending: false }),
      admin
        .from("observer_emails")
        .select("id, provider, email_address, imap_host, is_active, last_synced_at, last_error, created_at")
        .eq("merchant_id", merchant.id)
        .order("created_at", { ascending: false }),
      admin
        .from("payment_orders")
        .select("*")
        .eq("merchant_id", merchant.id)
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("bank_observations")
        .select("*")
        .eq("merchant_id", merchant.id)
        .order("observed_at", { ascending: false })
        .limit(30),
      admin
        .from("webhook_deliveries")
        .select("*")
        .eq("merchant_id", merchant.id)
        .order("delivered_at", { ascending: false })
        .limit(20),
    ]);

  return NextResponse.json({
    merchant,
    api_keys: keysRes.data || [],
    vpas: vpasRes.data || [],
    devices: devicesRes.data || [],
    emails: emailsRes.data || [],
    orders: ordersRes.data || [],
    observations: obsRes.data || [],
    webhooks: webhooksRes.data || [],
  });
}

export async function POST(req: NextRequest) {
  const { merchant } = await getOrProvisionMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const admin = createAdminClient();

  switch (body.action) {
    case "update_branding": {
      const { data, error } = await admin
        .from("merchants")
        .update({
          business_name:
            body.business_name !== undefined
              ? String(body.business_name || merchant.business_name).trim()
              : merchant.business_name,
          brand_name:
            body.brand_name !== undefined
              ? String(body.brand_name || merchant.brand_name).trim()
              : merchant.brand_name,
          primary_color:
            body.primary_color !== undefined
              ? String(body.primary_color || "#2563eb").trim()
              : merchant.primary_color,
          checkout_theme:
            body.checkout_theme !== undefined
              ? String(body.checkout_theme || "classic_blue").trim()
              : merchant.checkout_theme || "classic_blue",
          enabled_upi_apps:
            body.enabled_upi_apps && typeof body.enabled_upi_apps === "object"
              ? body.enabled_upi_apps
              : undefined,
          support_email:
            body.support_email !== undefined
              ? body.support_email
                ? String(body.support_email).trim()
                : null
              : merchant.support_email,
          support_phone:
            body.support_phone !== undefined
              ? body.support_phone
                ? String(body.support_phone).trim()
                : null
              : merchant.support_phone,
          logo_url: body.logo_url !== undefined ? body.logo_url : merchant.logo_url,
        })
        .eq("id", merchant.id)
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ merchant: data });
    }

    case "create_payment_link": {
      const amountInr = Number(body.amount_inr || 0);
      const amountPaise = Math.round(amountInr * 100);
      if (!Number.isInteger(amountPaise) || amountPaise < 100) {
        return NextResponse.json({ error: "Amount must be at least ₹1.00." }, { status: 400 });
      }

      const { data: vpas } = await admin
        .from("merchant_vpas")
        .select("vpa, payee_name, is_primary")
        .eq("merchant_id", merchant.id)
        .eq("is_active", true)
        .order("is_primary", { ascending: false });

      const selectedVpa = vpas?.[0];
      if (!selectedVpa) {
        return NextResponse.json(
          { error: "Please add an active UPI ID (VPA) first." },
          { status: 400 }
        );
      }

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
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      const { data: order, error } = await admin
        .from("payment_orders")
        .insert({
          id: orderId,
          merchant_id: merchant.id,
          mode: "live",
          amount_paise: amountPaise,
          payable_amount_paise: payableAmountPaise,
          currency: "INR",
          vpa_used: selectedVpa.vpa,
          payee_name: selectedVpa.payee_name || merchant.brand_name,
          description: String(body.remarks || "Payment Link").trim(),
          customer_name: body.customer_name ? String(body.customer_name).trim() : null,
          customer_phone: body.customer_phone ? String(body.customer_phone).trim() : null,
          status: "ACTIVE",
          metadata: { source: "payment_link" },
          expires_at: expiresAt,
        })
        .select("*")
        .single();

      if (error || !order) {
        return NextResponse.json({ error: error?.message || "Failed to create link" }, { status: 500 });
      }

      const appOrigin =
        process.env.NEXT_PUBLIC_APP_URL ||
        `${req.nextUrl.protocol}//${req.nextUrl.host}`;

      return NextResponse.json({
        order,
        payment_url: `${appOrigin}/pay/${order.id}`,
      });
    }

    case "create_api_key": {
      const mode = body.mode === "live" ? "live" : "test";
      const name = String(body.name || (mode === "live" ? "Live Key" : "Test Key")).trim();
      const pair = generateApiKeyPair(mode);

      const { data, error } = await admin
        .from("merchant_api_keys")
        .insert({
          merchant_id: merchant.id,
          name,
          mode,
          public_key: pair.publicKey,
          secret_key_hash: pair.secretKeyHash,
          secret_key_prefix: pair.secretKeyPrefix,
          webhook_secret: pair.webhookSecret,
          webhook_url: body.webhook_url ? String(body.webhook_url).trim() : null,
        })
        .select("id, name, mode, public_key, secret_key_prefix, webhook_url, webhook_secret, is_active, created_at")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ key: data, secret_key_once: pair.secretKey });
    }

    case "update_webhook": {
      const { error } = await admin
        .from("merchant_api_keys")
        .update({ webhook_url: body.webhook_url ? String(body.webhook_url).trim() : null })
        .eq("id", body.key_id)
        .eq("merchant_id", merchant.id);

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    case "add_vpa": {
      const vpa = String(body.vpa || "").trim().toLowerCase();
      const payeeName = String(body.payee_name || merchant.brand_name).trim();
      if (!vpa.includes("@")) {
        return NextResponse.json({ error: "Invalid UPI ID (must contain @)." }, { status: 400 });
      }
      const { count } = await admin
        .from("merchant_vpas")
        .select("id", { count: "exact", head: true })
        .eq("merchant_id", merchant.id);

      const { data, error } = await admin
        .from("merchant_vpas")
        .insert({
          merchant_id: merchant.id,
          vpa,
          payee_name: payeeName,
          is_primary: (count ?? 0) === 0,
        })
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ vpa: data });
    }

    case "delete_vpa": {
      await admin
        .from("merchant_vpas")
        .delete()
        .eq("id", body.vpa_id)
        .eq("merchant_id", merchant.id);
      return NextResponse.json({ ok: true });
    }

    case "register_device": {
      const deviceName = String(body.device_name || "My Android Phone").trim();
      const deviceIdentifier = `dev_${Date.now()}`;
      const deviceSecret = generateDeviceSecret();

      const { data, error } = await admin
        .from("observer_devices")
        .insert({
          merchant_id: merchant.id,
          device_name: deviceName,
          device_identifier: deviceIdentifier,
          device_secret: deviceSecret,
        })
        .select("id, device_name, device_identifier, is_active, created_at")
        .single();

      if (error || !data) {
        return NextResponse.json({ error: error?.message || "Failed to register device" }, { status: 400 });
      }

      const gatewayUrl =
        process.env.NEXT_PUBLIC_APP_URL ||
        `${req.nextUrl.protocol}//${req.nextUrl.host}`;

      const pairingConfig = {
        gateway_url: gatewayUrl,
        device_id: data.id,
        device_secret: deviceSecret,
        merchant_id: merchant.id,
        brand_name: merchant.brand_name,
      };

      return NextResponse.json({ device: data, pairing_config: pairingConfig });
    }

    case "review_order": {
      const status = body.decision === "approve" ? "VERIFIED" : "FAILED";
      const { data: updated, error } = await admin
        .from("payment_orders")
        .update({
          status,
          verified_by: "manual_admin",
          verified_at: status === "VERIFIED" ? new Date().toISOString() : null,
        })
        .eq("id", body.order_id)
        .eq("merchant_id", merchant.id)
        .select("*")
        .single();

      if (error || !updated) {
        return NextResponse.json({ error: error?.message || "Order not found" }, { status: 404 });
      }

      await dispatchMerchantWebhook({
        merchantId: merchant.id,
        orderId: updated.id,
        event: status === "VERIFIED" ? "payment.verified" : "payment.failed",
        orderData: updated,
      });

      return NextResponse.json({ order: updated });
    }

    case "set_primary_vpa": {
      await admin
        .from("merchant_vpas")
        .update({ is_primary: false })
        .eq("merchant_id", merchant.id);
      await admin
        .from("merchant_vpas")
        .update({ is_primary: true })
        .eq("id", body.vpa_id)
        .eq("merchant_id", merchant.id);
      return NextResponse.json({ ok: true });
    }

    case "delete_email": {
      await admin
        .from("observer_emails")
        .delete()
        .eq("id", body.email_id)
        .eq("merchant_id", merchant.id);
      return NextResponse.json({ ok: true });
    }

    case "delete_device": {
      await admin
        .from("observer_devices")
        .delete()
        .eq("id", body.device_id)
        .eq("merchant_id", merchant.id);
      return NextResponse.json({ ok: true });
    }

    case "retry_webhook": {
      const { data: order } = await admin
        .from("payment_orders")
        .select("*")
        .eq("id", body.order_id)
        .eq("merchant_id", merchant.id)
        .single();
      if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

      const event =
        order.status === "VERIFIED"
          ? "payment.verified"
          : order.status === "MANUAL_REVIEW"
          ? "payment.manual_review"
          : "payment.failed";
      const res = await dispatchMerchantWebhook({
        merchantId: merchant.id,
        orderId: order.id,
        event,
        orderData: order,
      });
      return NextResponse.json(res);
    }

    case "create_test_order": {
      const orderId = generateOrderId();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const { error } = await admin.from("payment_orders").insert({
        id: orderId,
        merchant_id: merchant.id,
        mode: "test",
        amount_paise: 1000,
        payable_amount_paise: 1000,
        currency: "INR",
        vpa_used: "test@cdmzone",
        payee_name: merchant.brand_name,
        description: "Dashboard Test Checkout (₹10)",
        status: "ACTIVE",
        expires_at: expiresAt,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ order_id: orderId });
    }

    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
}
