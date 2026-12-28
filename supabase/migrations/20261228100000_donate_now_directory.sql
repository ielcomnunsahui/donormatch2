-- Donate Now Directory, Appointment Queue, RLS, Triggers & Notification Settings
-- Reuses existing private.has_role, public.update_updated_at_column, and public.integration_settings.extra

-- 1. Partner & Research-Backed Blood Donation Centres Directory
CREATE TABLE IF NOT EXISTS public.donation_centres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id text UNIQUE,
  state text NOT NULL,
  city text NOT NULL,
  lga_area text,
  geopolitical_zone text,
  facility_name text NOT NULL,
  facility_type text,
  access_tier text NOT NULL DEFAULT 'verify_before_visit'
    CHECK (access_tier IN ('verified_partner', 'confirmed_donor_site', 'verify_before_visit', 'info_only')),
  donor_access_status text,
  accreditation_status text,
  evidence_date text,
  last_checked text,
  street_address text,
  phone text,
  email text,
  website_or_booking_url text,
  hours_notes text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  geo_precision text NOT NULL DEFAULT 'city_approx'
    CHECK (geo_precision IN ('exact', 'street_approx', 'city_approx', 'missing')),
  source_url text,
  secondary_source_url text,
  verification_notes text,
  accepts_whole_blood boolean NOT NULL DEFAULT true,
  accepts_components boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_donation_centres_state_active
  ON public.donation_centres (state, active);
CREATE INDEX IF NOT EXISTS idx_donation_centres_tier
  ON public.donation_centres (access_tier);

DROP TRIGGER IF EXISTS update_donation_centres_updated_at ON public.donation_centres;
CREATE TRIGGER update_donation_centres_updated_at
  BEFORE UPDATE ON public.donation_centres
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

GRANT SELECT ON public.donation_centres TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.donation_centres TO authenticated;
GRANT ALL ON public.donation_centres TO service_role;

ALTER TABLE public.donation_centres ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active donation centres" ON public.donation_centres;
CREATE POLICY "Public can view active donation centres"
  ON public.donation_centres
  FOR SELECT TO anon, authenticated
  USING (active = true);

DROP POLICY IF EXISTS "Admins manage donation centres" ON public.donation_centres;
CREATE POLICY "Admins manage donation centres"
  ON public.donation_centres
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (private.has_role(auth.uid(), 'admin'::public.app_role));

-- 2. Donation Appointments (Booking & SLA Queue)
CREATE SEQUENCE IF NOT EXISTS public.donation_code_seq;
REVOKE ALL ON SEQUENCE public.donation_code_seq FROM anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.donation_code_seq TO service_role;

CREATE TABLE IF NOT EXISTS public.donation_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text UNIQUE NOT NULL
    DEFAULT ('DON-' || lpad(nextval('public.donation_code_seq')::text, 6, '0')),
  full_name text NOT NULL,
  phone text NOT NULL,
  phone_normalized text NOT NULL,
  email text NOT NULL,
  sex text CHECK (sex IN ('male', 'female', 'other') OR sex IS NULL),
  age_confirmed_18_65 boolean NOT NULL DEFAULT false CHECK (age_confirmed_18_65 = true),
  blood_group text NOT NULL
    CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown')),
  last_donation_window text NOT NULL
    CHECK (last_donation_window IN ('never', 'under_3m', '3_to_6m', 'over_6m', 'not_sure')),
  donation_type text NOT NULL
    CHECK (donation_type IN ('whole_blood', 'component', 'unsure')),
  recent_donation_warning boolean NOT NULL DEFAULT false,
  state text NOT NULL,
  city text,
  centre_id uuid REFERENCES public.donation_centres(id) ON DELETE SET NULL,
  preferred_centre_name text NOT NULL,
  user_latitude numeric(9,6),
  user_longitude numeric(9,6),
  distance_km numeric(6,2),
  preferred_date date NOT NULL,
  preferred_time text NOT NULL CHECK (preferred_time IN ('morning', 'afternoon')),
  additional_info text,
  consent_accepted boolean NOT NULL DEFAULT false CHECK (consent_accepted = true),
  consent_timestamp timestamptz NOT NULL DEFAULT now(),
  join_emergency_alerts boolean NOT NULL DEFAULT false,
  linked_donor_code text,
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'contacting_centre', 'confirmed', 'completed', 'rescheduled', 'deferred', 'cancelled')),
  admin_notes text,
  assigned_to text,
  confirmed_at timestamptz,
  completed_at timestamptz,
  email_admin_status text NOT NULL DEFAULT 'pending'
    CHECK (email_admin_status IN ('pending', 'sent', 'queued', 'failed')),
  email_donor_status text NOT NULL DEFAULT 'pending'
    CHECK (email_donor_status IN ('pending', 'sent', 'queued', 'failed')),
  email_admin_error text,
  email_donor_error text,
  email_sent_at timestamptz,
  n8n_status text,
  n8n_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_donation_appointments_status_created
  ON public.donation_appointments (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_donation_appointments_state_status
  ON public.donation_appointments (state, status);
CREATE INDEX IF NOT EXISTS idx_donation_appointments_date
  ON public.donation_appointments (preferred_date);
CREATE INDEX IF NOT EXISTS idx_donation_appointments_email_created
  ON public.donation_appointments (lower(email), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_donation_appointments_phone_created
  ON public.donation_appointments (phone_normalized, created_at DESC);

DROP TRIGGER IF EXISTS update_donation_appointments_updated_at ON public.donation_appointments;
CREATE TRIGGER update_donation_appointments_updated_at
  BEFORE UPDATE ON public.donation_appointments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Zero anonymous privileges: inserts happen ONLY via service_role inside donate-appointment Edge Function
REVOKE ALL ON public.donation_appointments FROM anon;
GRANT SELECT, UPDATE, DELETE ON public.donation_appointments TO authenticated;
GRANT ALL ON public.donation_appointments TO service_role;

ALTER TABLE public.donation_appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage donation appointments" ON public.donation_appointments;
CREATE POLICY "Admins manage donation appointments"
  ON public.donation_appointments
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (private.has_role(auth.uid(), 'admin'::public.app_role));

-- 3. Seed notification settings row reusing existing integration_settings.extra jsonb column
INSERT INTO public.integration_settings (provider, label, enabled, webhook_url, extra)
VALUES (
  'donate_notifications',
  'Donation booking notifications',
  true,
  null,
  jsonb_build_object(
    'notification_email', 'team.donormatch@gmail.com',
    'cc_email', 'hello@donormatch.ng',
    'from_email', 'DonorMatch.ng <hello@donormatch.ng>',
    'sla_hours', 24
  )
)
ON CONFLICT (provider) DO NOTHING;
