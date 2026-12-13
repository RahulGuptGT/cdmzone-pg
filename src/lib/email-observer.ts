import { ImapFlow } from "imapflow";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import { parseBankCreditAlert } from "@/lib/upi";
import { dispatchMerchantWebhook } from "@/lib/webhooks";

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
    const pass = decryptSecret(obs.encrypted_credentials);
    const client = new ImapFlow({
      host: obs.imap_host || "imap.gmail.com",
      port: obs.imap_port || 993,
      secure: true,
      auth: { user: obs.email_address, pass },
      logger: false,
    });

    try {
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
            const parsed = parseBankCreditAlert(`${subject} ${bodyText}`);

            if (parsed.isCredit && parsed.amountPaise) {
              totalParsed += 1;

              if (parsed.utr) {
                const { data: dup } = await admin
                  .from("bank_observations")
                  .select("id")
                  .eq("merchant_id", obs.merchant_id)
                  .eq("utr", parsed.utr)
                  .limit(1);
                if (dup && dup.length > 0) continue;
              }

              let matchedOrderId: string | null = null;
              const { data: candidates } = await admin
                .from("payment_orders")
                .select("*")
                .eq("merchant_id", obs.merchant_id)
                .eq("payable_amount_paise", parsed.amountPaise)
                .in("status", ["ACTIVE", "PROCESSING", "MANUAL_REVIEW"])
                .order("created_at", { ascending: true })
                .limit(1);

              const matched = candidates?.[0];
              if (matched) {
                matchedOrderId = matched.id;
                totalMatched += 1;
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
                    merchantId: obs.merchant_id,
                    orderId: matched.id,
                    event: "payment.verified",
                    orderData: updated,
                  });
                }
              }

              await admin.from("bank_observations").insert({
                merchant_id: obs.merchant_id,
                source: "email_imap",
                sender: from,
                raw_message: subject.slice(0, 500),
                amount_paise: parsed.amountPaise,
                utr: parsed.utr,
                matched_order_id: matchedOrderId,
              });
            }
          }
        }
      } finally {
        lock.release();
      }
      await client.logout();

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
