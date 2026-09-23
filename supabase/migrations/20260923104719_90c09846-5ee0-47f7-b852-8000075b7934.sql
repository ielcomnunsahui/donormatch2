
-- ============ Ambassador communities ============
CREATE TABLE public.ambassador_communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'campus',
  whatsapp_url text,
  state text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ambassador_communities_kind_check CHECK (kind IN ('campus','state'))
);
CREATE UNIQUE INDEX ambassador_communities_name_kind_key ON public.ambassador_communities (lower(name), kind);

GRANT SELECT ON public.ambassador_communities TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ambassador_communities TO authenticated;
GRANT ALL ON public.ambassador_communities TO service_role;
ALTER TABLE public.ambassador_communities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active communities" ON public.ambassador_communities
  FOR SELECT TO anon, authenticated USING (active = true);
CREATE POLICY "Admins manage communities" ON public.ambassador_communities
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_ambassador_communities_updated_at
  BEFORE UPDATE ON public.ambassador_communities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ Ambassadors ============
CREATE SEQUENCE IF NOT EXISTS public.ambassador_code_seq;
GRANT USAGE ON SEQUENCE public.ambassador_code_seq TO anon, authenticated, service_role;

CREATE TABLE public.ambassadors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ambassador_code text NOT NULL DEFAULT ('AMB-' || lpad(nextval('public.ambassador_code_seq')::text, 6, '0')),
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  state text,
  lga text,
  school text,
  registering_under text NOT NULL DEFAULT 'campus',
  community_id uuid REFERENCES public.ambassador_communities(id) ON DELETE SET NULL,
  blood_group text,
  donated_before boolean NOT NULL DEFAULT false,
  willing_to_donate boolean NOT NULL DEFAULT true,
  last_donation_date date,
  preferred_donation_state text,
  consent boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ambassadors_registering_under_check CHECK (registering_under IN ('campus','state'))
);
CREATE UNIQUE INDEX ambassadors_code_key ON public.ambassadors (ambassador_code);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ambassadors TO authenticated;
GRANT ALL ON public.ambassadors TO service_role;
ALTER TABLE public.ambassadors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view ambassadors" ON public.ambassadors
  FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins update ambassadors" ON public.ambassadors
  FOR UPDATE TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins delete ambassadors" ON public.ambassadors
  FOR DELETE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_ambassadors_updated_at
  BEFORE UPDATE ON public.ambassadors
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ Seed the 11 communities ============
INSERT INTO public.ambassador_communities (name, kind, state, whatsapp_url) VALUES
  ('University of Ibadan', 'campus', 'Oyo', 'https://chat.whatsapp.com/Ds7h7FXIJpR15RiCBliAJZ?s=sw&p=a&mlu=4&ilr=4'),
  ('Kwara State', 'state', 'Kwara', 'https://chat.whatsapp.com/EZvQeH1gHOtJPAZld9CxOp'),
  ('LAUTECH', 'campus', 'Oyo', 'https://chat.whatsapp.com/GUxSp232Jsh9FbNaew7FYt'),
  ('FUTMINNA', 'campus', 'Niger', 'https://chat.whatsapp.com/LGdRpKNmWMuB7gQqBfsXn5'),
  ('University of Ilorin', 'campus', 'Kwara', 'https://chat.whatsapp.com/IQJshO04GJo9k79D6n2Acg?mode=gi_t'),
  ('University of Benin', 'campus', 'Edo', 'https://chat.whatsapp.com/HP5AtTVpkNT3Xbc2jgVhkq?s=cl&p=a&mlu=4&ilr=4'),
  ('KWASU', 'campus', 'Kwara', 'https://chat.whatsapp.com/BP3LpHMRrbfCVdvVKFIuUb'),
  ('Adewumi University', 'campus', NULL, 'https://chat.whatsapp.com/BthugkPcJCPI9zOSNAGHgs'),
  ('Lead City University', 'campus', 'Oyo', 'https://chat.whatsapp.com/B9tm7wi4YQH6lJVVapEYqM?s=sh&p=i&mlu=4&ilr=4'),
  ('Borno State', 'state', 'Borno', 'https://chat.whatsapp.com/CMdl22JPQJ585Iu8KDhLsB?s=sw&p=i&mlu=4&ilr=4'),
  ('UDUS', 'campus', 'Sokoto', 'https://chat.whatsapp.com/H42DcKgTe2T7x5490MEDVX');

-- ============ Ambassador registration RPC ============
CREATE OR REPLACE FUNCTION public.register_ambassador(
  p_full_name text,
  p_phone text,
  p_email text,
  p_state text,
  p_lga text,
  p_school text,
  p_registering_under text,
  p_community_id uuid,
  p_blood_group text,
  p_donated_before boolean,
  p_willing_to_donate boolean,
  p_last_donation_date date,
  p_preferred_donation_state text,
  p_consent boolean
)
RETURNS TABLE (ambassador_code text, community_name text, whatsapp_url text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
BEGIN
  IF p_consent IS NOT TRUE THEN
    RAISE EXCEPTION 'Consent is required to register as an ambassador';
  END IF;
  IF coalesce(trim(p_full_name), '') = '' OR coalesce(trim(p_phone), '') = '' THEN
    RAISE EXCEPTION 'Name and phone number are required';
  END IF;

  INSERT INTO public.ambassadors (
    full_name, phone, email, state, lga, school, registering_under, community_id,
    blood_group, donated_before, willing_to_donate, last_donation_date,
    preferred_donation_state, consent
  ) VALUES (
    trim(p_full_name), trim(p_phone), nullif(trim(coalesce(p_email,'')),''),
    nullif(trim(coalesce(p_state,'')),''), nullif(trim(coalesce(p_lga,'')),''),
    nullif(trim(coalesce(p_school,'')),''), coalesce(p_registering_under,'campus'), p_community_id,
    nullif(trim(coalesce(p_blood_group,'')),''), coalesce(p_donated_before,false),
    coalesce(p_willing_to_donate,true), p_last_donation_date,
    nullif(trim(coalesce(p_preferred_donation_state,'')),''), true
  )
  RETURNING ambassadors.ambassador_code INTO v_code;

  RETURN QUERY
  SELECT v_code, c.name, c.whatsapp_url
  FROM public.ambassador_communities c
  WHERE c.id = p_community_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT v_code, NULL::text, NULL::text;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_ambassador(text,text,text,text,text,text,text,uuid,text,boolean,boolean,date,text,boolean)
  TO anon, authenticated, service_role;

-- ============ Subscription plans ============
CREATE TABLE public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  label text NOT NULL,
  mobilisations integer NOT NULL,
  monthly_fee_ngn integer NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.subscription_plans TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscription_plans TO authenticated;
GRANT ALL ON public.subscription_plans TO service_role;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active plans" ON public.subscription_plans
  FOR SELECT TO anon, authenticated USING (active = true);
CREATE POLICY "Admins manage plans" ON public.subscription_plans
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_subscription_plans_updated_at
  BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.subscription_plans (code, label, mobilisations, monthly_fee_ngn, sort_order) VALUES
  ('essential',    'DonorMatch Essential',    15, 100000, 1),
  ('plus',         'DonorMatch Plus',         25, 150000, 2),
  ('priority',     'DonorMatch Priority',     40, 200000, 3),
  ('institutional','DonorMatch Institutional',60, 300000, 4);

ALTER TABLE public.institution_accounts
  ADD COLUMN IF NOT EXISTS plan_code text NOT NULL DEFAULT 'essential',
  ADD COLUMN IF NOT EXISTS mobilisations_used integer NOT NULL DEFAULT 0;

UPDATE public.institution_accounts SET monthly_fee_ngn = 100000 WHERE monthly_fee_ngn = 50000;
ALTER TABLE public.institution_accounts ALTER COLUMN monthly_fee_ngn SET DEFAULT 100000;

-- ============ New individual request fee: 10,000 ============
ALTER TABLE public.blood_requests ALTER COLUMN payment_amount_ngn SET DEFAULT 10000;
DROP POLICY IF EXISTS "Anyone can create a blood request" ON public.blood_requests;
CREATE POLICY "Anyone can create a blood request" ON public.blood_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (payment_status = ANY (ARRAY['unpaid'::text, 'subscription'::text]))
    AND (payment_amount_ngn IN (0, 10000))
    AND (status = ANY (ARRAY['pending'::text, 'awaiting_payment'::text, 'matching'::text]))
  );

-- ============ Donor dashboard lookups ============
CREATE OR REPLACE FUNCTION public.donor_login(p_code text, p_phone text)
RETURNS TABLE (
  donor_code text, full_name text, phone text, email text, blood_type text,
  city text, availability text, last_donation_date date, created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT d.donor_code, d.full_name, d.phone, d.email, d.blood_type, d.city,
         d.availability, d.last_donation_date, d.created_at
  FROM public.donor_registrations d
  WHERE upper(trim(d.donor_code)) = upper(trim(p_code))
    AND regexp_replace(d.phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.donor_login(text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.donor_update_profile(
  p_code text, p_phone text, p_new_phone text, p_city text,
  p_availability text, p_last_donation_date date
)
RETURNS TABLE (
  donor_code text, full_name text, phone text, email text, blood_type text,
  city text, availability text, last_donation_date date, created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  SELECT d.id INTO v_id
  FROM public.donor_registrations d
  WHERE upper(trim(d.donor_code)) = upper(trim(p_code))
    AND regexp_replace(d.phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  LIMIT 1;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'No matching donor record';
  END IF;

  UPDATE public.donor_registrations d SET
    phone = coalesce(nullif(trim(coalesce(p_new_phone,'')),''), d.phone),
    city = coalesce(nullif(trim(coalesce(p_city,'')),''), d.city),
    availability = coalesce(nullif(trim(coalesce(p_availability,'')),''), d.availability),
    last_donation_date = coalesce(p_last_donation_date, d.last_donation_date)
  WHERE d.id = v_id;

  RETURN QUERY
  SELECT d.donor_code, d.full_name, d.phone, d.email, d.blood_type, d.city,
         d.availability, d.last_donation_date, d.created_at
  FROM public.donor_registrations d WHERE d.id = v_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.donor_update_profile(text,text,text,text,text,date) TO anon, authenticated, service_role;

-- ============ Request tracking ============
CREATE OR REPLACE FUNCTION public.track_request(p_query text)
RETURNS TABLE (
  hospital_name text, blood_type text, units integer, urgency text, location text,
  status text, payment_status text, alert_status text, alert_sent_at timestamptz,
  donors_contacted integer, created_at timestamptz, reference text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.hospital_name, r.blood_type, r.units, r.urgency, r.location,
         r.status, r.payment_status, r.n8n_status, r.n8n_sent_at,
         r.n8n_matched_count, r.created_at, p.reference
  FROM public.blood_requests r
  LEFT JOIN public.payments p ON p.blood_request_id = r.id
  WHERE upper(trim(coalesce(p.reference,''))) = upper(trim(p_query))
     OR (
        length(regexp_replace(coalesce(p_query,''), '\D', '', 'g')) >= 7
        AND regexp_replace(r.phone, '\D', '', 'g') = regexp_replace(p_query, '\D', '', 'g')
     )
  ORDER BY r.created_at DESC
  LIMIT 10;
$$;
GRANT EXECUTE ON FUNCTION public.track_request(text) TO anon, authenticated, service_role;
