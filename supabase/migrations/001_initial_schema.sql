-- CDM Zone Payment Gateway (pg.cdmzone.in) — Initial PostgreSQL Schema

-- 1. Merchants Table
CREATE TABLE IF NOT EXISTS public.merchants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  business_name TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#2563eb',
  support_email TEXT,
  support_phone TEXT,
  is_super_admin BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Merchant API Keys & Webhooks
CREATE TABLE IF NOT EXISTS public.merchant_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Default Key',
  mode TEXT NOT NULL DEFAULT 'live' CHECK (mode IN ('live', 'test')),
  public_key TEXT NOT NULL UNIQUE,
  secret_key_hash TEXT NOT NULL,
  secret_key_prefix TEXT NOT NULL,
  webhook_url TEXT,
  webhook_secret TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Merchant UPI VPAs
CREATE TABLE IF NOT EXISTS public.merchant_vpas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  vpa TEXT NOT NULL,
  payee_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, vpa)
);

-- 4. Android Observer Devices
CREATE TABLE IF NOT EXISTS public.observer_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL,
  device_identifier TEXT NOT NULL,
  device_secret TEXT NOT NULL,
  app_version TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_heartbeat_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, device_identifier)
);

-- 5. Read-Only Bank Email Observers
CREATE TABLE IF NOT EXISTS public.observer_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('gmail_oauth', 'imap_readonly')),
  email_address TEXT NOT NULL,
  imap_host TEXT,
  imap_port INTEGER DEFAULT 993,
  encrypted_credentials TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_synced_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, email_address)
);

-- 6. Payment Orders
CREATE TABLE IF NOT EXISTS public.payment_orders (
  id TEXT PRIMARY KEY,
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  external_order_id TEXT,
  mode TEXT NOT NULL DEFAULT 'live' CHECK (mode IN ('live', 'test')),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  payable_amount_paise BIGINT NOT NULL CHECK (payable_amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  vpa_used TEXT,
  payee_name TEXT,
  description TEXT,
  customer_name TEXT,
  customer_email TEXT,
  customer_phone TEXT,
  return_url TEXT,
  status TEXT NOT NULL DEFAULT 'CREATED' CHECK (
    status IN ('CREATED', 'ACTIVE', 'PROCESSING', 'MANUAL_REVIEW', 'VERIFIED', 'FAILED', 'EXPIRED', 'CANCELLED')
  ),
  utr TEXT,
  verified_by TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Bank Observations (Parsed SMS / Notification / Email credits)
CREATE TABLE IF NOT EXISTS public.bank_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('android_sms', 'android_notif', 'email_imap', 'gmail_oauth')),
  sender TEXT,
  raw_message TEXT NOT NULL,
  amount_paise BIGINT,
  utr TEXT,
  matched_order_id TEXT REFERENCES public.payment_orders(id) ON DELETE SET NULL,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Webhook Deliveries
CREATE TABLE IF NOT EXISTS public.webhook_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL REFERENCES public.payment_orders(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  target_url TEXT NOT NULL,
  payload JSONB NOT NULL,
  http_status INTEGER,
  response_body TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_api_keys_merchant ON public.merchant_api_keys(merchant_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_secret_hash ON public.merchant_api_keys(secret_key_hash) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_vpas_merchant ON public.merchant_vpas(merchant_id) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_observer_devices_merchant ON public.observer_devices(merchant_id);
CREATE INDEX IF NOT EXISTS idx_observer_emails_merchant ON public.observer_emails(merchant_id);
CREATE INDEX IF NOT EXISTS idx_orders_merchant_created ON public.payment_orders(merchant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_open_match ON public.payment_orders(merchant_id, payable_amount_paise)
  WHERE status IN ('CREATED', 'ACTIVE', 'PROCESSING');
CREATE INDEX IF NOT EXISTS idx_observations_merchant ON public.bank_observations(merchant_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhooks_order ON public.webhook_deliveries(order_id);

-- Updated_at trigger for merchants
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_merchants_updated_at ON public.merchants;
CREATE TRIGGER trg_merchants_updated_at
  BEFORE UPDATE ON public.merchants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS on all tables
ALTER TABLE public.merchants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_vpas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observer_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observer_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Merchants
CREATE POLICY "merchants_select_own" ON public.merchants
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "merchants_insert_own" ON public.merchants
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "merchants_update_own" ON public.merchants
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- RLS Policies: Merchant-owned child tables
CREATE POLICY "api_keys_all_own" ON public.merchant_api_keys
  FOR ALL TO authenticated
  USING (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())))
  WITH CHECK (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())));

CREATE POLICY "vpas_all_own" ON public.merchant_vpas
  FOR ALL TO authenticated
  USING (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())))
  WITH CHECK (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())));

CREATE POLICY "devices_all_own" ON public.observer_devices
  FOR ALL TO authenticated
  USING (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())))
  WITH CHECK (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())));

CREATE POLICY "emails_all_own" ON public.observer_emails
  FOR ALL TO authenticated
  USING (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())))
  WITH CHECK (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())));

CREATE POLICY "orders_all_own" ON public.payment_orders
  FOR ALL TO authenticated
  USING (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())))
  WITH CHECK (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())));

CREATE POLICY "observations_select_own" ON public.bank_observations
  FOR SELECT TO authenticated
  USING (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())));

CREATE POLICY "webhooks_select_own" ON public.webhook_deliveries
  FOR SELECT TO authenticated
  USING (merchant_id IN (SELECT id FROM public.merchants WHERE user_id = (select auth.uid())));

-- Storage Buckets for Merchant Logos and APK Releases
INSERT INTO storage.buckets (id, name, public)
VALUES ('merchant-logos', 'merchant-logos', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('apk-releases', 'apk-releases', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies (merchant-logos: public read, owner upload/update/delete)
DROP POLICY IF EXISTS "logos_public_read" ON storage.objects;
CREATE POLICY "logos_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'merchant-logos');

DROP POLICY IF EXISTS "logos_auth_insert" ON storage.objects;
CREATE POLICY "logos_auth_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'merchant-logos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS "logos_auth_update" ON storage.objects;
CREATE POLICY "logos_auth_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'merchant-logos' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'merchant-logos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS "logos_auth_delete" ON storage.objects;
CREATE POLICY "logos_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'merchant-logos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS "apk_public_read" ON storage.objects;
CREATE POLICY "apk_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'apk-releases');

-- Enable Realtime on payment_orders and bank_observations
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'payment_orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_orders;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bank_observations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.bank_observations;
  END IF;
END $$;
