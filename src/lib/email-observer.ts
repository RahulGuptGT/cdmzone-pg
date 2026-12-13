import { ImapFlow } from "imapflow";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import { parseBankCreditAlert } from "@/lib/upi";
import { dispatchMerchantWebhook } from "@/lib/webhooks";

async function recordAndMatchAlert(params: {
  merchantId: string;
  source: "email_imap" | "gmail_oauth";
  sender: string;
  rawMessage: string;
}) {
  const parsed = parseBankCreditAlert(params.rawMessage);
  if (!parsed.isCredit || !parsed.amountPaise) {
    return { parsed: 0, matched: 0 };
  }

  const admin = createAdminClient();

  if (parsed.utr) {
    const { data: dup } = await admin
      .from("bank_observations")
      .select("id")
      .eq("merchant_id", params.merchantId)
      .eq("utr", parsed.utr)
      .limit(1);
    if (dup && dup.length > 0) {
      return { parsed: 1, matched: 0 };
    }
  }

  let matchedOrderId: string | null = null;
  let matchedCount = 0;

  const { data: candidates } = await admin
    .from("payment_orders")
    .select("*")
    .eq("merchant_id", params.merchantId)
    .eq("payable_amount_paise", parsed.amountPaise)
    .in("status", ["ACTIVE", "PROCESSING", "MANUAL_REVIEW"])
    .order("created_at", { ascending: true })
    .limit(1);

  const matched = candidates?.[0];
  if (matched) {
    matchedOrderId = matched.id;
    matchedCount = 1;
    const { data: updated } = await admin
      .from("payment_orders")
      .update({
        status: "VERIFIED",
        utr: parsed.utr || matched.utr,
        verified_by: "email_observer",
        verified_at: new Date().toISOString(),
      })
      .eq("id", matched.id)
      .select("*")
      .single();

    if (updated) {
      await dispatchMerchantWebhook({
        merchantId: params.merchantId,
        orderId: matched.id,
        event: "payment.verified",
        orderData: updated,
      });
    }
  }

  await admin.from("bank_observations").insert({
    merchant_id: params.merchantId,
    source: params.source,
    sender: params.sender,
    raw_message: params.rawMessage.slice(0, 500),
    amount_paise: parsed.amountPaise,
    utr: parsed.utr,
    matched_order_id: matchedOrderId,
  });

  return { parsed: 1, matched: matchedCount };
}

async function syncGmailOAuth(obs: {
  id: string;
  merchant_id: string;
  encrypted_credentials: string;
}) {
  const creds = JSON.parse(decryptSecret(obs.encrypted_credentials)) as {
    refresh_token: string;
    access_token?: string;
  };

  let accessToken = creds.access_token || "";
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (clientId && clientSecret && creds.refresh_token) {
    const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: creds.refresh_token,
        grant_type: "refresh_token",
      }),
    });
    if (refreshRes.ok) {
      const refreshJson = await refreshRes.json();
      if (refreshJson.access_token) {
        accessToken = refreshJson.access_token;
      }
    }
  }

  const listRes = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=15&q=" +
      encodeURIComponent("credited OR received OR UPI"),
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!listRes.ok) {
    throw new Error(`Gmail API error: HTTP ${listRes.status}`);
  }

  const listJson = (await listRes.json()) as { messages?: Array<{ id: string }> };
  let parsed = 0;
  let matched = 0;

  for (const m of listJson.messages || []) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;
    const msgJson = (await msgRes.json()) as {
      snippet?: string;
      payload?: { headers?: Array<{ name: string; value: string }> };
    };
    const headers = msgJson.payload?.headers || [];
    const subject = headers.find((h) => h.name === "Subject")?.value || "";
    const from = headers.find((h) => h.name === "From")?.value || "";
    const res = await recordAndMatchAlert({
      merchantId: obs.merchant_id,
      source: "gmail_oauth",
      sender: from,
      rawMessage: `${subject} ${msgJson.snippet || ""}`.trim(),
    });
    parsed += res.parsed;
    matched += res.matched;
  }

  return { parsed, matched };
}

export async function syncEmailObserversForMerchant(merchantId?: string) {
  const admin = createAdminClient();
  let query = admin.from("observer_emails").select("*").eq("is_active", true);
  if (merchantId) {
    query = query.eq("merchant_id", merchantId);
  }

  const { data: observers } = await query;
  if (!observers || observers.length === 0) {
    return { parsed: 0, matched: 0, checked: 0 };
  }

  let totalParsed = 0;
  let totalMatched = 0;

  for (const obs of observers) {
    if (!obs.encrypted_credentials) continue;

    try {
      if (obs.provider === "gmail_oauth") {
        const res = await syncGmailOAuth(obs);
        totalParsed += res.parsed;
        totalMatched += res.matched;
      } else {
        const pass = decryptSecret(obs.encrypted_credentials);
        const client = new ImapFlow({
          host: obs.imap_host || "imap.gmail.com",
          port: obs.imap_port || 993,
          secure: true,
          auth: { user: obs.email_address, pass },
          logger: false,
        });

        await client.connect();
        const lock = await client.getMailboxLock("INBOX", { readOnly: true });
        try {
          const totalMessages = client.mailbox ? client.mailbox.exists : 0;
          if (totalMessages > 0) {
            const startSeq = Math.max(1, totalMessages - 14);
            for await (const msg of client.fetch(`${startSeq}:*`, {
              envelope: true,
              source: true,
            })) {
              const subject = msg.envelope?.subject || "";
              const from = msg.envelope?.from?.[0]?.address || "";
              const bodyText = msg.source ? msg.source.toString("utf8").slice(0, 4000) : "";
              const res = await recordAndMatchAlert({
                merchantId: obs.merchant_id,
                source: "email_imap",
                sender: from,
                rawMessage: `${subject} ${bodyText}`,
              });
              totalParsed += res.parsed;
              totalMatched += res.matched;
            }
          }
        } finally {
          lock.release();
        }
        await client.logout();
      }

      await admin
        .from("observer_emails")
        .update({ last_synced_at: new Date().toISOString(), last_error: null })
        .eq("id", obs.id);
    } catch (err) {
      await admin
        .from("observer_emails")
        .update({ last_error: err instanceof Error ? err.message : "Sync failed" })
        .eq("id", obs.id);
    }
  }

  return { parsed: totalParsed, matched: totalMatched, checked: observers.length };
}

/**
 * Automatically syncs email observers for a merchant if at least `minIntervalMs`
 * has passed since the last sync. Safe to call on checkout polling.
 */
export async function syncEmailIfDue(merchantId: string, minIntervalMs = 6000) {
  const admin = createAdminClient();
  const { data: observers } = await admin
    .from("observer_emails")
    .select("id, last_synced_at")
    .eq("merchant_id", merchantId)
    .eq("is_active", true);

  if (!observers || observers.length === 0) {
    return null;
  }

  const now = Date.now();
  const due = observers.some((obs) => {
    if (!obs.last_synced_at) return true;
    return now - new Date(obs.last_synced_at).getTime() >= minIntervalMs;
  });

  if (!due) {
    return null;
  }

  // Stamp last_synced_at immediately to prevent concurrent overlapping syncs
  await admin
    .from("observer_emails")
    .update({ last_synced_at: new Date().toISOString() })
    .eq("merchant_id", merchantId)
    .eq("is_active", true);

  return syncEmailObserversForMerchant(merchantId);
}
