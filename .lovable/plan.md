# Connect emergency blood requests to the n8n workflow

When a blood request is fully paid for (or covered by an institution subscription), DonorMatch will automatically send the emergency request to your n8n workflow, and store whatever n8n sends back so you can see it in the admin dashboard.

## What changes for users

**Donor sign-up** gains the extra details your n8n donor table expects:
- Email address (required) and gender
- Precise location: donors can tap "Use my location" to attach their coordinates, otherwise we geocode their state + local government automatically in the background

**Hospital / individual request** — no visible change other than a confirmation that responders have been alerted once payment goes through.

**Admin dashboard** — each blood request row shows whether the emergency alert was sent, when, and the reply from n8n (for example how many donors were contacted). Failed sends are visible with the error and can be retried with a button.

## Trigger

The workflow fires once, right after a payment is confirmed:
- Individual requests: when Flutterwave verification marks the payment successful (both the browser-return path and the webhook path).
- Hospital / institution requests: immediately on submit, since the subscription already covers it.

It will not fire twice for the same request.

## URL

We'll use your test URL for now:
`https://donormatch.app.n8n.cloud/webhook-test/emergency-blood-request`

It will be stored as a secret (`N8N_EMERGENCY_WEBHOOK_URL`) so you can swap in the production URL later without a code change. Note: n8n test URLs only receive data while the workflow editor is open and listening.

## Technical details

**Database migration**
- `donor_registrations`: add `email`, `gender`, `latitude numeric`, `longitude numeric`, `address`, plus stats columns matching your n8n donor table (`response_rate`, `successful_donations`, `ignored_requests`, `average_response_time`) defaulting to 0.
- `blood_requests`: add `latitude numeric`, `longitude numeric`, `n8n_status text`, `n8n_sent_at timestamptz`, `n8n_response jsonb`, `n8n_error text`.
- Keep existing anon INSERT policies working (extend the WITH CHECK only where needed; new n8n columns are admin-writable only).
- Grants unchanged; admins can read the new columns.

**New edge function `n8n-emergency`**
- Action `dispatch`: takes a `request_id`, loads the blood request with the service role, refuses unless `payment_status` is `paid` or `subscription` and `n8n_status` is not already `sent`, then POSTs to the webhook.
- Payload keys use the field names from your tables: `request-id`, `hospital-id`, `blood-group`, `request_status`, `location`, `latitude`, `longitude`, plus `units`, `urgency`, `contact_person`, `phone`, `hospital_name`, `state`, `lga`.
- Stores response body/status in `n8n_response`, sets `n8n_status` to `sent` or `failed` with `n8n_error`. Timeout 15s; failure never blocks the payment.
- Action `retry`: admin-only (verify JWT in code + `private.has_role`), re-runs dispatch for one request.

**Wiring**
- `flutterwave-payment`: after a payment is marked `succeeded` and the blood request flips to `matching`, fire the dispatch (both verify and webhook paths).
- `blood-request`: for `requester_type = 'hospital'`, fire dispatch right after insert.
- `HospitalPage`: shows alert state in the success screen.
- `AdminPage`: new columns + "Resend alert" action on the blood requests tab.
- `DonorPage`: new email/gender fields and geolocation capture; coordinates resolved from state+LGA when the browser location is declined.

**Secret to add:** `N8N_EMERGENCY_WEBHOOK_URL`

## Out of scope

Pushing donor records into n8n's own donor table, and any n8n-side workflow building — this plan only sends emergency requests out and records the reply.
