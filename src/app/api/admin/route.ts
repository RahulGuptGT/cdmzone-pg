import { NextRequest, NextResponse } from "next/server";
import { getOrProvisionMerchant } from "@/lib/merchant-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const { merchant } = await getOrProvisionMerchant();
  if (!merchant || !merchant.is_super_admin) {
    return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
  }

  const admin = createAdminClient();
  const [merchantsRes, ordersRes, devicesRes] = await Promise.all([
    admin.from("merchants").select("*").order("created_at", { ascending: false }),
    admin
      .from("payment_orders")
      .select("*, merchants(brand_name, email)")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("observer_devices")
      .select("id, merchant_id, device_name, last_heartbeat_at, is_active")
      .order("last_heartbeat_at", { ascending: false }),
  ]);

  return NextResponse.json({
    merchants: merchantsRes.data || [],
    orders: ordersRes.data || [],
    devices: devicesRes.data || [],
  });
}

export async function POST(req: NextRequest) {
  const { merchant } = await getOrProvisionMerchant();
  if (!merchant || !merchant.is_super_admin) {
    return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
  }

  const body = await req.json();
  const admin = createAdminClient();

  if (body.action === "toggle_merchant_status") {
    const nextStatus = body.status === "suspended" ? "suspended" : "active";
    await admin
      .from("merchants")
      .update({ status: nextStatus })
      .eq("id", body.target_merchant_id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
}
