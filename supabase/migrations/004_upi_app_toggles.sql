-- Add per-UPI-app toggle configuration for Checkout Studio
ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS enabled_upi_apps JSONB NOT NULL DEFAULT '{"gpay":true,"paytm":true,"fampay":true,"bhim":true,"phonepe":false,"mobikwik":false}'::jsonb;
