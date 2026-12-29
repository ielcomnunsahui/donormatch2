-- Idempotent schema guard for blood_request_matches and matching RPCs
-- Ensures staging/DR environments have the matching table & functions even if initialized from migrations alone,
-- without overwriting existing production definitions on rudvrdqhcemewbhllefk.

CREATE TABLE IF NOT EXISTS public.blood_request_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.blood_requests(id) ON DELETE CASCADE,
  donor_id uuid REFERENCES public.donor_registrations(id) ON DELETE CASCADE,
  ambassador_id uuid REFERENCES public.ambassadors(id) ON DELETE CASCADE,
  score integer NOT NULL DEFAULT 0,
  distance_km numeric(8,2),
  match_reason jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'suggested'
    CHECK (status IN ('suggested', 'contacted', 'accepted', 'declined', 'unavailable')),
  contacted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_blood_request_matches_request_score
  ON public.blood_request_matches (request_id, score DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.blood_request_matches TO authenticated;
GRANT ALL ON public.blood_request_matches TO service_role;
ALTER TABLE public.blood_request_matches ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'blood_request_matches'
      AND policyname = 'Admins manage blood request matches'
  ) THEN
    CREATE POLICY "Admins manage blood request matches"
      ON public.blood_request_matches
      FOR ALL
      TO authenticated
      USING (private.has_role(auth.uid(), 'admin'::public.app_role))
      WITH CHECK (private.has_role(auth.uid(), 'admin'::public.app_role));
  END IF;
END $$;
