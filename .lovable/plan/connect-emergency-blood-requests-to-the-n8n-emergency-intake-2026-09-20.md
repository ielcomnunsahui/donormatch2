# Connect emergency blood requests to the n8n "Emergency Intake" workflow

Looking at your workflow screenshot, the flow is: **Emergency Blood Request Webhook (GET)** → Get Hospital Details → Edit Fields → Create a row (emergency_requests) → Retrieve Compatible Donors → Calculate Donor Proximity → AI Donor Ranking → Parse AI JSON → Retrieve donors → email donors (Gmail) → Respond to Webhook.

So n8n already owns the donor list, hospital lookup, matching, ranking and donor emails. DonorMatch's job is simply to **call the webhook with the emergency details and store the ranked-donor reply**.

## Two things to sort out first

**1. The webhook is a GET node.** That means details travel as query parameters in the URL, not as a JSON body. The plan below sends them as query parameters. If you'd rather it be a POST with a JSON body, switch the webhook node's method to POST and tell me — one-line change on our side.

**2. Hospital ID.** "Get Hospital Details" looks the hospital up by `hospital-id` in your n8n hospital table. DonorMatch doesn't know those IDs today, so the lookup would fail. Plan: add a **n8n hospital ID** field to our hospitals list, and let admins fill it in (plus a field on the request form for institutions). When a request has no matching n8n hospital ID, we send the hospital name and coordinates instead so your workflow can still fall back gracefully.

## What changes for users

**Donor sign-up** gains the fields your n8n donor table expects, so our donors can eventually be synced across: email address (required), gender, and precise location — donors can tap "Use my location", otherwise we resolve coordinates from their state + local government.

**Requests** — after payment (or straight away for subscribed institutions), the emergency goes to n8n automatically. The success screen tells the requester that responders are being alerted, and shows how many donors n8n matched.

**Admin dashboard** — each blood request shows whether the alert was sent, when, the ranked donors n8n returned, and any error, with a "Resend alert" button.

## Trigger

Fires once per request, never twice:
- Individual requests: when Flutterwave verification marks the payment successful (both browser-return and webhook paths).
- Hospital / institution requests: immediately on submit, since the subscription covers it.

## URL

Test URL for now: `https://donormatch.app.n8n.cloud/webhook-test/emergency-blood-request`

Stored as a secret (`N8N_EMERGENCY_WEBHOOK_URL`) so you can swap in the production URL (`/webhook/...`) without a code change. The test URL only receives data while the n8n editor is open and listening, so the first live test has to happen with the editor open.

## Technical details

**Database migration**
- `donor_registrations`: add `email`, `gender`, `latitude numeric`, `longitude numeric`, `address`; keep existing anon INSERT policy (consent check) intact.
- `blood_requests`: add `latitude numeric`, `longitude numeric`, `n8n_hospital_id text`, `n8n_status text`, `n8n_sent_at timestamptz`, `n8n_response jsonb`, `n8n_error text`, `n8n_matched_count int`. The anon INSERT check stays as-is; the n8n_* columns are only written by the service role.
- `hospitals`: add `n8n_hospital_id text` so admins can map our facilities to your n8n hospital table.

**New edge function `n8n-emergency`**
- `dispatch`: loads the request with the service role, refuses unless `payment_status` is `paid`/`subscription` and `n8n_status` is not already `sent`, then calls the webhook.
- Query parameters match your table field names exactly: `request-id`, `hospital-id`, `blood-group`, `request_status`, `location`, `latitude`, `longitude`, plus `units`, `urgency`, `contact_person`, `phone`, `hospital_name`, `state`, `lga`.
- Reads the "Respond to Webhook" reply, stores it in `n8n_response`, counts the returned donors into `n8n_matched_count`, sets `n8n_status` to `sent` or `failed` with `n8n_error`. 25-second timeout (the AI ranking step takes time); a failure never blocks or reverses the payment.
- `retry`: admin-only (JWT verified in code + `private.has_role`), re-runs dispatch for one request.

**Wiring**
- `flutterwave-payment`: dispatch after the payment is marked `succeeded` and the request flips to `matching` (verify and webhook paths).
- `blood-request`: dispatch right after insert for `requester_type = 'hospital'`.
- `HospitalPage`: success screen reports alert status and matched donor count.
- `AdminPage`: new alert columns and a "Resend alert" action on the blood requests tab.
- `DonorPage`: email/gender fields plus location capture.

**Secret to add:** `N8N_EMERGENCY_WEBHOOK_URL`

## Out of scope

Pushing our donor records into n8n's donor table, and any changes inside n8n itself — this plan only sends emergencies out and records the ranked reply.
