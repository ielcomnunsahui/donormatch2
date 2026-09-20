ALTER TABLE public.donor_registrations
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS latitude numeric,
  ADD COLUMN IF NOT EXISTS longitude numeric;

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS latitude numeric,
  ADD COLUMN IF NOT EXISTS longitude numeric,
  ADD COLUMN IF NOT EXISTS n8n_hospital_id text,
  ADD COLUMN IF NOT EXISTS n8n_status text,
  ADD COLUMN IF NOT EXISTS n8n_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS n8n_response jsonb,
  ADD COLUMN IF NOT EXISTS n8n_error text,
  ADD COLUMN IF NOT EXISTS n8n_matched_count integer;

ALTER TABLE public.hospitals
  ADD COLUMN IF NOT EXISTS n8n_hospital_id text;

CREATE INDEX IF NOT EXISTS idx_blood_requests_n8n_status ON public.blood_requests (n8n_status);