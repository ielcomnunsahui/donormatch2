CREATE SEQUENCE IF NOT EXISTS public.donor_code_seq;
CREATE SEQUENCE IF NOT EXISTS public.hospital_code_seq;
CREATE SEQUENCE IF NOT EXISTS public.institution_code_seq;

ALTER TABLE public.donor_registrations
  ADD COLUMN IF NOT EXISTS donor_code text;
ALTER TABLE public.hospitals
  ADD COLUMN IF NOT EXISTS hospital_code text;
ALTER TABLE public.institution_accounts
  ADD COLUMN IF NOT EXISTS institution_code text;

-- Backfill existing rows in join order
WITH ordered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS rn FROM public.donor_registrations WHERE donor_code IS NULL
)
UPDATE public.donor_registrations d
SET donor_code = 'DNR-' || lpad(o.rn::text, 6, '0')
FROM ordered o WHERE o.id = d.id;

WITH ordered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS rn FROM public.hospitals WHERE hospital_code IS NULL
)
UPDATE public.hospitals h
SET hospital_code = 'HSP-' || lpad(o.rn::text, 6, '0')
FROM ordered o WHERE o.id = h.id;

WITH ordered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS rn FROM public.institution_accounts WHERE institution_code IS NULL
)
UPDATE public.institution_accounts i
SET institution_code = 'INS-' || lpad(o.rn::text, 6, '0')
FROM ordered o WHERE o.id = i.id;

SELECT setval('public.donor_code_seq', GREATEST((SELECT count(*) FROM public.donor_registrations), 1));
SELECT setval('public.hospital_code_seq', GREATEST((SELECT count(*) FROM public.hospitals), 1));
SELECT setval('public.institution_code_seq', GREATEST((SELECT count(*) FROM public.institution_accounts), 1));

ALTER TABLE public.donor_registrations
  ALTER COLUMN donor_code SET DEFAULT 'DNR-' || lpad(nextval('public.donor_code_seq')::text, 6, '0');
ALTER TABLE public.hospitals
  ALTER COLUMN hospital_code SET DEFAULT 'HSP-' || lpad(nextval('public.hospital_code_seq')::text, 6, '0');
ALTER TABLE public.institution_accounts
  ALTER COLUMN institution_code SET DEFAULT 'INS-' || lpad(nextval('public.institution_code_seq')::text, 6, '0');

ALTER TABLE public.donor_registrations ALTER COLUMN donor_code SET NOT NULL;
ALTER TABLE public.hospitals ALTER COLUMN hospital_code SET NOT NULL;
ALTER TABLE public.institution_accounts ALTER COLUMN institution_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS donor_registrations_donor_code_key ON public.donor_registrations (donor_code);
CREATE UNIQUE INDEX IF NOT EXISTS hospitals_hospital_code_key ON public.hospitals (hospital_code);
CREATE UNIQUE INDEX IF NOT EXISTS institution_accounts_institution_code_key ON public.institution_accounts (institution_code);

GRANT USAGE, SELECT ON SEQUENCE public.donor_code_seq TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.hospital_code_seq TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.institution_code_seq TO anon, authenticated, service_role;