-- Add idempotency_key support to payment_orders
ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_merchant_idempotency
  ON public.payment_orders(merchant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
