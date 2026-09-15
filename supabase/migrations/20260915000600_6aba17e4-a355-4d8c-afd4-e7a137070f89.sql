DROP POLICY IF EXISTS "Anyone can create a blood request" ON public.blood_requests;
CREATE POLICY "Anyone can create a blood request"
ON public.blood_requests
FOR INSERT
TO anon, authenticated
WITH CHECK (
  payment_status IN ('unpaid', 'subscription')
  AND payment_amount_ngn = 5000
  AND status IN ('pending', 'awaiting_payment', 'matching')
);

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;