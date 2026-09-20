CREATE OR REPLACE FUNCTION public.register_donor(
  p_full_name text,
  p_phone text,
  p_email text,
  p_gender text,
  p_address text,
  p_blood_type text,
  p_availability text,
  p_city text,
  p_latitude numeric,
  p_longitude numeric,
  p_last_donation_date date
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
BEGIN
  IF coalesce(trim(p_full_name), '') = '' OR coalesce(trim(p_phone), '') = '' OR coalesce(trim(p_blood_type), '') = '' THEN
    RAISE EXCEPTION 'Missing required donor details';
  END IF;

  INSERT INTO public.donor_registrations (
    full_name, phone, email, gender, address, blood_type, availability,
    city, latitude, longitude, last_donation_date, consent
  ) VALUES (
    trim(p_full_name), trim(p_phone), nullif(trim(p_email), ''), nullif(trim(p_gender), ''),
    nullif(trim(p_address), ''), p_blood_type, p_availability, p_city,
    p_latitude, p_longitude, p_last_donation_date, true
  )
  RETURNING donor_code INTO v_code;

  RETURN v_code;
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_donor(text, text, text, text, text, text, text, text, numeric, numeric, date) TO anon, authenticated, service_role;