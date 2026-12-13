-- Add checkout_theme to merchants for Razorpay/PayQ-style theme studio
ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS checkout_theme TEXT NOT NULL DEFAULT 'classic_blue';
