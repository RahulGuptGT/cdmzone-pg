import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateOrderId } from "@/lib/crypto";

export async function POST() {
  const admin = createAdminClient();
  const { data: merchants } = await admin
    .from("merchants")
    .select("id, brand_name")
    .eq("is_super_admin", true)
    .limit(1);

  const merchant = merchants?.[0];
  if (!merchant) {
    return NextResponse.json(
      { error: "Demo merchant not initialized yet. Please sign up first." },
      { status: 404 }
    );
  }

  const orderId = generateOrderId();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const { error } = await admin.from("payment_orders").insert({
    id: orderId,
    merchant_id: merchant.id,
    mode: "test",
    amount_paise: 19900,
    payable_amount_paise: 19900,
    currency: "INR",
    vpa_used: "demo@cdmzone",
    payee_name: merchant.brand_name || "CDM Zone Demo",
    description: "Interactive Test Checkout (₹199)",
    status: "ACTIVE",
    expires_at: expiresAt,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ order_id: orderId });
}
