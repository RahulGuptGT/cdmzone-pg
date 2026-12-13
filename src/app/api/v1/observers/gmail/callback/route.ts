import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptSecret, hmacSha256Hex, timingSafeEqualHex } from "@/lib/crypto";

export async function GET(req: NextRequest) {
  const appOrigin =
    process.env.NEXT_PUBLIC_APP_URL ||
    `${req.nextUrl.protocol}//${req.nextUrl.host}`;

  const code = req.nextUrl.searchParams.get("code");
  const stateParam = req.nextUrl.searchParams.get("state");
  const oauthError = req.nextUrl.searchParams.get("error");

  if (oauthError || !code || !stateParam) {
    return NextResponse.redirect(
      new URL(
        `/dashboard?tab=observers&gmail_error=${encodeURIComponent(
          oauthError || "Google sign-in was cancelled."
        )}`,
        appOrigin
      )
    );
  }

  // Verify HMAC-signed state
  let merchantId = "";
  try {
    const decoded = Buffer.from(stateParam, "base64url").toString("utf8");
    const [mId, ts, sig] = decoded.split(".");
    const stateSecret = process.env.ENCRYPTION_MASTER_KEY || "fallback-state-secret";
    const expectedSig = hmacSha256Hex(stateSecret, `${mId}.${ts}`);
    if (!mId || !ts || !sig || !timingSafeEqualHex(expectedSig, sig)) {
      throw new Error("Invalid state signature");
    }
    if (Math.abs(Date.now() - Number(ts)) > 15 * 60 * 1000) {
      throw new Error("Expired OAuth state");
    }
    merchantId = mId;
  } catch {
    return NextResponse.redirect(
      new URL(
        `/dashboard?tab=observers&gmail_error=${encodeURIComponent("Invalid OAuth state.")}`,
        appOrigin
      )
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL(
        `/dashboard?tab=observers&gmail_error=${encodeURIComponent(
          "Google OAuth credentials missing on server."
        )}`,
        appOrigin
      )
    );
  }

  const redirectUri = `${appOrigin}/api/v1/observers/gmail/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error(tokenJson.error_description || "Token exchange failed");
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const userJson = await userRes.json();
    const emailAddress = userJson.email;
    if (!emailAddress) {
      throw new Error("Could not read Gmail address");
    }

    const refreshToken = tokenJson.refresh_token || tokenJson.access_token;
    const encrypted = encryptSecret(
      JSON.stringify({
        refresh_token: refreshToken,
        access_token: tokenJson.access_token,
      })
    );

    const admin = createAdminClient();
    await admin.from("observer_emails").upsert(
      {
        merchant_id: merchantId,
        provider: "gmail_oauth",
        email_address: emailAddress,
        imap_host: "gmail.googleapis.com",
        encrypted_credentials: encrypted,
        is_active: true,
        last_error: null,
      },
      { onConflict: "merchant_id,email_address" }
    );

    return NextResponse.redirect(
      new URL("/dashboard?tab=observers&gmail=connected", appOrigin)
    );
  } catch (err) {
    return NextResponse.redirect(
      new URL(
        `/dashboard?tab=observers&gmail_error=${encodeURIComponent(
          err instanceof Error ? err.message : "Gmail connection failed"
        )}`,
        appOrigin
      )
    );
  }
}
