-- Hospital directory
CREATE TABLE public.hospitals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  state text NOT NULL,
  lga text,
  is_registered boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.hospitals TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.hospitals TO authenticated;
GRANT ALL ON public.hospitals TO service_role;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can search hospitals" ON public.hospitals FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage hospitals" ON public.hospitals FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX hospitals_state_idx ON public.hospitals (state);
CREATE INDEX hospitals_name_idx ON public.hospitals (lower(name));
CREATE TRIGGER set_hospitals_updated_at BEFORE UPDATE ON public.hospitals FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Institution (hospital/clinic) accounts and onboarding
CREATE TABLE public.institution_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_name text NOT NULL,
  institution_type text NOT NULL,
  contact_person text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  state text NOT NULL,
  lga text NOT NULL,
  address text,
  bed_count integer,
  notes text,
  status text NOT NULL DEFAULT 'registered',
  proposal_sent_at timestamptz,
  interview_at timestamptz,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  next_billing_at timestamptz,
  monthly_fee_ngn integer NOT NULL DEFAULT 50000,
  access_code text NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.institution_accounts TO authenticated;
GRANT ALL ON public.institution_accounts TO service_role;
ALTER TABLE public.institution_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view institutions" ON public.institution_accounts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins update institutions" ON public.institution_accounts FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admins delete institutions" ON public.institution_accounts FOR DELETE TO authenticated USING (true);
CREATE INDEX institution_accounts_email_idx ON public.institution_accounts (lower(email));
CREATE TRIGGER set_institution_accounts_updated_at BEFORE UPDATE ON public.institution_accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Blood request additions
ALTER TABLE public.blood_requests
  ADD COLUMN requester_type text NOT NULL DEFAULT 'individual',
  ADD COLUMN patient_name text,
  ADD COLUMN state text,
  ADD COLUMN lga text,
  ADD COLUMN payment_status text NOT NULL DEFAULT 'unpaid',
  ADD COLUMN payment_reference text,
  ADD COLUMN payment_amount_ngn integer NOT NULL DEFAULT 5000;

-- Payments
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose text NOT NULL,
  reference text NOT NULL UNIQUE,
  amount_ngn integer NOT NULL,
  currency text NOT NULL DEFAULT 'NGN',
  status text NOT NULL DEFAULT 'pending',
  provider text NOT NULL DEFAULT 'simulated',
  payer_name text,
  payer_contact text,
  blood_request_id uuid REFERENCES public.blood_requests(id) ON DELETE SET NULL,
  institution_account_id uuid REFERENCES public.institution_accounts(id) ON DELETE SET NULL,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view payments" ON public.payments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins update payments" ON public.payments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admins delete payments" ON public.payments FOR DELETE TO authenticated USING (true);
CREATE INDEX payments_created_at_idx ON public.payments (created_at DESC);
CREATE TRIGGER set_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Email log
CREATE TABLE public.email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_account_id uuid REFERENCES public.institution_accounts(id) ON DELETE CASCADE,
  to_email text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  template text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.email_log TO authenticated;
GRANT ALL ON public.email_log TO service_role;
ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view emails" ON public.email_log FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins update emails" ON public.email_log FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admins delete emails" ON public.email_log FOR DELETE TO authenticated USING (true);
CREATE TRIGGER set_email_log_updated_at BEFORE UPDATE ON public.email_log FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();