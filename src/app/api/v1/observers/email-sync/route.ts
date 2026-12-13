import { NextRequest, NextResponse } from "next/server";
import { ImapFlow } from "imapflow";
import { getOrProvisionMerchant } from "@/lib/merchant-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptSecret } from "@/lib/crypto";
import { syncEmailObserversForMerchant } from "@/lib/email-observer";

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
    const result = await syncEmailObserversForMerchant(merchant.id);
    if (result.checked === 0) {
      return NextResponse.json({ error: "No active read-only email observer connected." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, parsed: result.parsed, matched: result.matched });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
