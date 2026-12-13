import { NextRequest, NextResponse } from "next/server";
import { syncEmailObserversForMerchant } from "@/lib/email-observer";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Sweep stale expired orders
  const admin = createAdminClient();
  const { count: expiredCount } = await admin
    .from("payment_orders")
    .update({ status: "EXPIRED" }, { count: "exact" })
    .in("status", ["CREATED", "ACTIVE", "PROCESSING"])
    .lt("expires_at", new Date().toISOString());

  const result = await syncEmailObserversForMerchant();
  return NextResponse.json({ ok: true, expired_swept: expiredCount || 0, ...result });
}
