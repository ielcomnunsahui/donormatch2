ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS provider_transaction_id text,
  ADD COLUMN IF NOT EXISTS failure_reason text;

CREATE UNIQUE INDEX IF NOT EXISTS payments_reference_unique_idx
  ON public.payments (reference);

CREATE INDEX IF NOT EXISTS payments_provider_transaction_id_idx
  ON public.payments (provider_transaction_id)
  WHERE provider_transaction_id IS NOT NULL;