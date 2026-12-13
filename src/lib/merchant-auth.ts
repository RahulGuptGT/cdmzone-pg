import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateApiKeyPair } from "@/lib/crypto";

export interface MerchantRecord {
  id: string;
  user_id: string;
  email: string;
  business_name: string;
  brand_name: string;
  logo_url: string | null;
  primary_color: string;
  checkout_theme?: string;
  enabled_upi_apps?: Record<string, boolean>;
  support_email: string | null;
  support_phone: string | null;
  is_super_admin: boolean;
  status: string;
  created_at: string;
}

export async function getOrProvisionMerchant(): Promise<{
  user: { id: string; email?: string } | null;
  merchant: MerchantRecord | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, merchant: null };
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("merchants")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (existing) {
    return { user, merchant: existing as MerchantRecord };
  }

  // Auto-provision merchant profile & initial test API key on first login
  const defaultName =
    (user.user_metadata?.business_name as string) ||
    (user.email ? user.email.split("@")[0] : "My Business");

  // Make the first registered user or cdmzone@rahulgupta.site a super admin automatically
  const { count } = await admin
    .from("merchants")
    .select("id", { count: "exact", head: true });
  const isFirstOrOwner =
    (count ?? 0) === 0 || user.email?.toLowerCase() === "cdmzone@rahulgupta.site";

  const { data: created, error } = await admin
    .from("merchants")
    .insert({
      user_id: user.id,
      email: user.email || "",
      business_name: defaultName,
      brand_name: defaultName,
      support_email: user.email || null,
      is_super_admin: isFirstOrOwner,
    })
    .select("*")
    .single();

  if (error || !created) {
    return { user, merchant: null };
  }

  const testKeys = generateApiKeyPair("test");
  await admin.from("merchant_api_keys").insert({
    merchant_id: created.id,
    name: "Default Test Key",
    mode: "test",
    public_key: testKeys.publicKey,
    secret_key_hash: testKeys.secretKeyHash,
    secret_key_prefix: testKeys.secretKeyPrefix,
    webhook_secret: testKeys.webhookSecret,
  });

  return { user, merchant: created as MerchantRecord };
}
