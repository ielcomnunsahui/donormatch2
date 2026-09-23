# Ambassadors, dashboards, admin webhook & new pricing

## What exists today

- Institutions already have a dashboard: on /institution they enter their access code and see their plan, trial dates, DonorMatch ID and billing.
- Donors have no way back in after signing up — they only see their DNR code once, on the confirmation card.
- Individuals who request blood see a success screen and then nothing; there is no way to check on a request later.
- The n8n webhook address is stored as a backend secret, so only I can change it — there is no screen for it.
- Pricing is hard-coded at ₦5,000 per request and ₦50,000/month flat for institutions, in the forms, the payment functions, the FAQ, the Terms page and a database rule.

## 1. Ambassador registration (/ambassador)

One form, in the order you gave:

- Personal: full name, phone/WhatsApp, email, state, LGA, school/institution.
- Ambassador community: registering under Campus or State, then pick the school (campus) or state — the list comes from the database, so it grows as you add schools.
- Blood donor info: blood group (incl. "I don't know"), donated before yes/no, willing to donate yes/no, last donation date, preferred donation state.
- Consent yes/no — required to submit.

After submitting, a confirmation card shows their DonorMatch ambassador ID and a big "Join the WhatsApp community" button using the link attached to the school or state they chose. If that community has no link yet, the card says we will send it by WhatsApp instead, and the registration is still saved.

The 11 communities you listed (University of Ibadan, Kwara State, LAUTECH, FUTMINNA, University of Ilorin, University of Benin, KWASU, Adewumi University, Lead City University, Borno State, UDUS) are loaded in as the starting list, tagged campus or state.

## 2. Admin: ambassador management

New "Ambassadors" tab:

- List of every ambassador with name, ID, phone, email, state/LGA, school or state community, blood group, donation history, willingness and consent date; search and filter by community, and export to CSV.
- Separate "Communities" panel to add, rename, edit the WhatsApp link, mark campus vs state, and turn a community on or off. Changes appear on the registration form immediately.

## 3. Admin: change the n8n webhook

New "Settings" tab: the emergency webhook address, an on/off switch, a "Last updated" line, and a "Send test" button that pings n8n and reports the answer. Alerts read the saved address first and fall back to the stored secret if it is blank.

## 4. Donor dashboard (/donor/dashboard)

- Sign in with DonorMatch ID + the phone used at sign-up; both must match. Session stays on the device.
- Shows name, ID, blood type, city, availability, last donation date and days until eligible again; donor can update phone, city, availability, last donation date and pause/resume availability.
- Linked from the sign-up confirmation card and the menu.

## 5. Request tracking (/track)

- Enter the request reference or phone number to see that one request: hospital, blood type, units, urgency, payment status, matching status, when the alert went out and how many donors were contacted. No donor names or numbers shown.

## 6. New pricing

- Individual/family blood request: ₦10,000 (was ₦5,000).
- Hospital packages, chosen at registration and changeable by admin:
  - Essential — 15 donor mobilisations — ₦100,000/month
  - Plus — 25 — ₦150,000/month
  - Priority — 40 — ₦200,000/month
  - Institutional — 60 — ₦300,000/month
- The institution page gets a plan picker with these four cards; the dashboard shows the chosen plan, monthly fee, mobilisations included and how many are used this billing month.
- Each paid request or dispatched alert under a subscription counts as one mobilisation; when the allowance runs out the dashboard prompts an upgrade, and admin can top up.
- FAQ and Terms wording updated to the new figures; the free-trial month stays.

## 7. LifeDrop comparison (no changes made)

Stronger there: one emotional promise up front, a named founder story, hard proof numbers and an award, a tappable demo, and a warm paper/blood-red look. Stronger here: a real working backend — payments, institution accounts, DonorMatch IDs, live matching, admin dashboard, newsroom. Biggest gap to close later: trust signals on the homepage (real numbers, the story, named partner hospitals) and a three-step "how it works". Say the word and I will do that separately.

## Technical notes

- New tables: `ambassador_communities` (name, kind campus/state, whatsapp_url, active) and `ambassadors` (profile, community_id, blood fields, consent, `AMB-000001` code via sequence). Anon insert allowed with consent = true; admin-only select/update/delete; communities readable by anon (active only).
- Registration goes through a SECURITY DEFINER `register_ambassador(...)` returning the code and the community's WhatsApp link, matching the existing `register_donor` pattern.
- Pricing: `REQUEST_FEE_NGN` → 10000 in `blood-request`, `HospitalPage`, and the `blood_requests` insert policy's `payment_amount_ngn = 5000` check; new `subscription_plans` table (code, label, mobilisations, monthly_fee_ngn) with `institution_accounts.plan_code` + `mobilisations_used`, replacing the flat `MONTHLY_FEE_NGN` in `institution-onboarding` and `InstitutionPage`.
- n8n webhook stored in `integration_settings` (provider `n8n`), read by `_shared/n8n.ts` before `N8N_EMERGENCY_WEBHOOK_URL`.
- Donor/request lookups via SECURITY DEFINER functions returning whitelisted columns only; generic "no match" on failure.
- New routes: `/ambassador`, `/donor/dashboard`, `/track`.
