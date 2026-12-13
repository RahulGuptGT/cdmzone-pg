import { NextRequest, NextResponse } from "next/server";
import { syncEmailObserversForMerchant } from "@/lib/email-observer";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await syncEmailObserversForMerchant();
  return NextResponse.json({ ok: true, ...result });
}
