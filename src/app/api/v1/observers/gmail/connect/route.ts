import { NextRequest, NextResponse } from "next/server";
import { getOrProvisionMerchant } from "@/lib/merchant-auth";
import { hmacSha256Hex } from "@/lib/crypto";

export async function GET(req: NextRequest) {
  const { merchant } = await getOrProvisionMerchant();
  if (!merchant) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const appOrigin =
    process.env.NEXT_PUBLIC_APP_URL ||
    `${req.nextUrl.protocol}//${req.nextUrl.host}`;

  if (!clientId) {
    return NextResponse.redirect(
      new URL(
        "/dashboard?tab=observers&gmail_error=" +
          encodeURIComponent("GOOGLE_CLIENT_ID is not configured on the server yet."),
        appOrigin
      )
    );
  }

  const redirectUri = `${appOrigin}/api/v1/observers/gmail/callback`;
  const ts = Date.now().toString();
  const stateSecret = process.env.ENCRYPTION_MASTER_KEY || "fallback-state-secret";
  const sig = hmacSha256Hex(stateSecret, `${merchant.id}.${ts}`);
  const state = Buffer.from(`${merchant.id}.${ts}.${sig}`).toString("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope:
      "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/userinfo.email",
    access_type: "offline",
    prompt: "consent",
    state,
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
}
