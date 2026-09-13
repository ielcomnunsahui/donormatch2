-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Blood requests
CREATE TABLE public.blood_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  phone TEXT NOT NULL,
  location TEXT NOT NULL,
  blood_type TEXT NOT NULL,
  units INTEGER NOT NULL CHECK (units > 0 AND units <= 100),
  urgency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.blood_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can create a blood request"
ON public.blood_requests FOR INSERT TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can view blood requests"
ON public.blood_requests FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can update blood requests"
ON public.blood_requests FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete blood requests"
ON public.blood_requests FOR DELETE TO authenticated
USING (true);

CREATE TRIGGER set_blood_requests_updated_at
BEFORE UPDATE ON public.blood_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Donor registrations
CREATE TABLE public.donor_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  blood_type TEXT NOT NULL,
  city TEXT NOT NULL,
  last_donation_date DATE,
  availability TEXT NOT NULL,
  consent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.donor_registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can register as donor"
ON public.donor_registrations FOR INSERT TO anon, authenticated
WITH CHECK (consent = true);

CREATE POLICY "Authenticated users can view donor registrations"
ON public.donor_registrations FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can update donor registrations"
ON public.donor_registrations FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete donor registrations"
ON public.donor_registrations FOR DELETE TO authenticated
USING (true);

CREATE TRIGGER set_donor_registrations_updated_at
BEFORE UPDATE ON public.donor_registrations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Partner inquiries
CREATE TABLE public.partner_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  partnership_type TEXT NOT NULL,
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.partner_inquiries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit a partner inquiry"
ON public.partner_inquiries FOR INSERT TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can view partner inquiries"
ON public.partner_inquiries FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can update partner inquiries"
ON public.partner_inquiries FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete partner inquiries"
ON public.partner_inquiries FOR DELETE TO authenticated
USING (true);

CREATE TRIGGER set_partner_inquiries_updated_at
BEFORE UPDATE ON public.partner_inquiries
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_blood_requests_created_at ON public.blood_requests(created_at DESC);
CREATE INDEX idx_donor_registrations_created_at ON public.donor_registrations(created_at DESC);
CREATE INDEX idx_partner_inquiries_created_at ON public.partner_inquiries(created_at DESC);