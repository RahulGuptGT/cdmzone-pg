import { NextRequest, NextResponse } from "next/server";
import { ImapFlow } from "imapflow";
import { getOrProvisionMerchant } from "@/lib/merchant-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { parseBankCreditAlert } from "@/lib/upi";
import { dispatchMerchantWebhook } from "@/lib/webhooks";

export async function POST(req: NextRequest) {
  const { merchant } = await getOrProvisionMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const admin = createAdminClient();

  // Save new read-only email observer config
  if (body.action === "connect") {
    const emailAddress = String(body.email_address || "").trim();
    const appPassword = String(body.app_password || "").trim();
    const imapHost = String(body.imap_host || "imap.gmail.com").trim();
    const imapPort = Number(body.imap_port || 993);

    if (!emailAddress || !appPassword) {
      return NextResponse.json(
        { error: "Email address and read-only App Password are required." },
        { status: 400 }
      );
    }

    // Verify read-only IMAP login before saving
    const client = new ImapFlow({
      host: imapHost,
      port: imapPort,
      secure: true,
      auth: { user: emailAddress, pass: appPassword },
      logger: false,
    });

    try {
      await client.connect();
      await client.logout();
    } catch (err) {
      return NextResponse.json(
        {
          error: `IMAP connection failed: ${
            err instanceof Error ? err.message : "Check your App Password & IMAP access"
          }`,
        },
        { status: 400 }
      );
    }

    const encrypted = encryptSecret(appPassword);
    const { data, error } = await admin
      .from("observer_emails")
      .upsert(
        {
          merchant_id: merchant.id,
          provider: "imap_readonly",
          email_address: emailAddress,
          imap_host: imapHost,
          imap_port: imapPort,
          encrypted_credentials: encrypted,
          is_active: true,
          last_error: null,
        },
        { onConflict: "merchant_id,email_address" }
      )
      .select("id, email_address, imap_host, is_active, last_synced_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, observer: data });
  }

  // Sync recent emails (read-only)
  if (body.action === "sync") {
    const { data: observers } = await admin
      .from("observer_emails")
      .select("*")
      .eq("merchant_id", merchant.id)
      .eq("is_active", true);

    if (!observers || observers.length === 0) {
      return NextResponse.json({ error: "No active read-only email observer connected." }, { status: 400 });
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
        // Open INBOX in read-only mode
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
              const combined = `${subject} ${bodyText}`;
              const parsed = parseBankCreditAlert(combined);

              if (parsed.isCredit && parsed.amountPaise) {
                totalParsed += 1;

                // Deduplicate by UTR if present
                if (parsed.utr) {
                  const { data: dup } = await admin
                    .from("bank_observations")
                    .select("id")
                    .eq("merchant_id", merchant.id)
                    .eq("utr", parsed.utr)
                    .limit(1);
                  if (dup && dup.length > 0) continue;
                }

                let matchedOrderId: string | null = null;
                const { data: candidates } = await admin
                  .from("payment_orders")
                  .select("*")
                  .eq("merchant_id", merchant.id)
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
                      merchantId: merchant.id,
                      orderId: matched.id,
                      event: "payment.verified",
                      orderData: updated,
                    });
                  }
                }

                await admin.from("bank_observations").insert({
                  merchant_id: merchant.id,
                  source: "email_imap",
                  sender: from,
                  raw_message: `${subject}`.slice(0, 500),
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
          .update({
            last_error: err instanceof Error ? err.message : "Sync failed",
          })
          .eq("id", obs.id);
      }
    }

    return NextResponse.json({ ok: true, parsed: totalParsed, matched: totalMatched });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
