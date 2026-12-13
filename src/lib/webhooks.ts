import { createAdminClient } from "@/lib/supabase/admin";
import { hmacSha256Hex } from "@/lib/crypto";

export async function dispatchMerchantWebhook(params: {
  merchantId: string;
  orderId: string;
  event: string;
  orderData: Record<string, unknown>;
}) {
  const admin = createAdminClient();

  const { data: keys } = await admin
    .from("merchant_api_keys")
    .select("webhook_url, webhook_secret")
    .eq("merchant_id", params.merchantId)
    .eq("is_active", true)
    .not("webhook_url", "is", null)
    .limit(1);

  const keyConfig = keys?.[0];
  if (!keyConfig?.webhook_url) {
    return { skipped: true, reason: "No webhook_url configured" };
  }

  const payload = {
    event: params.event,
    created_at: new Date().toISOString(),
    data: params.orderData,
  };
  const bodyString = JSON.stringify(payload);
  const signature = hmacSha256Hex(keyConfig.webhook_secret, bodyString);

  let httpStatus: number | null = null;
  let responseBody = "";

  try {
    const res = await fetch(keyConfig.webhook_url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CDMZone-Event": params.event,
        "X-CDMZone-Signature": signature,
      },
      body: bodyString,
      signal: AbortSignal.timeout(8000),
    });
    httpStatus = res.status;
    responseBody = (await res.text()).slice(0, 1000);
  } catch (err) {
    httpStatus = 0;
    responseBody = err instanceof Error ? err.message : "Network error";
  }

  await admin.from("webhook_deliveries").insert({
    merchant_id: params.merchantId,
    order_id: params.orderId,
    event: params.event,
    target_url: keyConfig.webhook_url,
    payload,
    http_status: httpStatus,
    response_body: responseBody,
  });

  return { delivered: httpStatus !== null && httpStatus >= 200 && httpStatus < 300, httpStatus };
}
