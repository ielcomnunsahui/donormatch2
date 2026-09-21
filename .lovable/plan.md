# Admin webhook control, donor & request dashboards

## What exists today

- Institutions already have a dashboard: on /institution they enter their access code and see their plan, trial dates, DonorMatch ID and billing.
- Donors have no way back in after signing up — they only see their DNR code once, on the confirmation card.
- Individuals who request blood see a success screen and then nothing; there is no way to check on a request later.
- The n8n webhook address is stored as a backend secret, so only I can change it — there is no screen for it.

## 1. Admin: change the n8n webhook

New "Settings" tab in the admin dashboard:

- Field for the emergency webhook address, an on/off switch, a "Last updated" line, and a "Send test" button that pings the address and reports whether n8n answered.
- Saved in the existing integration settings table (admin-only), so you can switch between the n8n test address and the live one yourself without waiting on me.
- Emergency alerts read the saved address first and fall back to the stored secret if the field is blank, so nothing breaks during the switch.

## 2. Donor dashboard (/donor/dashboard)

- Sign in with DonorMatch ID + the phone number used at sign-up; both must match. Session kept on the device only.
- Shows: name, DonorMatch ID, blood type, city, availability, last donation date, and how many days until eligible again.
- Donor can update phone, city, availability and last donation date, and pause/resume availability.
- Link from the confirmation card after sign-up and from the top menu.

## 3. Request tracking (/track)

- Enter the request reference (or phone number) to see one request: hospital, blood type, units, urgency, payment status, matching status, when the donor alert went out, and how many donors were contacted.
- No donor names or numbers are ever shown here.
- Linked from the blood request success screen and the menu.

## 4. LifeDrop comparison (no changes)

Where LifeDrop is stronger:

- One clear emotional promise up front ("You are someone's type") instead of a feature list.
- A founder story with a named face — instant trust, which matters a lot for handing over health data and money.
- Hard proof: donors registered, lives supported, hospitals ready, plus an award. DonorMatch shows no numbers at all.
- A tappable demo so a visitor understands the flow before committing.
- Warm paper-and-blood-red palette with big display type; feels human rather than administrative.

Where DonorMatch is stronger: a real working backend — payments, institution accounts, donor IDs, a live matching workflow, an admin dashboard and a newsroom. LifeDrop is largely a story page pointing at WhatsApp.

Biggest gap to close later: trust signals on the homepage (real numbers, a story, named partner hospitals) and a plain "how it works" in three steps. Say the word and I will do that as a separate piece of work.

## Technical notes

- Settings row in `integration_settings` (provider `n8n`), read by `_shared/n8n.ts` before `N8N_EMERGENCY_WEBHOOK_URL`; edge functions use the service role so RLS stays admin-only.
- Donor and request lookups go through new SECURITY DEFINER functions (`donor_login(code, phone)`, `donor_update_profile(...)`, `track_request(ref_or_phone)`) that return only the whitelisted columns; RLS on the tables stays closed to anon.
- Rate-limit lookups by returning a generic "no match" on failure to avoid probing for donor records.
- New routes in App.tsx: `/donor/dashboard`, `/track`.
