# DonorMatch.ng

**Right Donor. Right Place. Right Time. Save Lives.**

DonorMatch.ng is Nigeria's real-time blood access and voluntary donor coordination platform — connecting hospitals, patients' families, verified partner blood banks, and voluntary blood donors across all 36 states and the FCT.

---

## Core Capabilities

- **Donate Now & Live Blood Bank Directory (`/donate`):** Interactive nationwide directory of 169+ hospital blood banks and NBSC centres across Nigeria, featuring low-bandwidth live mapping (Esri World Topo + 2G/3G Lite Mode), real-time Haversine distance sorting, save-first appointment booking (`DON-XXXXXX`), and instant email notifications.
- **Emergency Blood Requests (`/hospital`):** One-time emergency donor mobilisation for individuals/families (via Flutterwave) and subscription-backed requests for registered hospitals and clinics.
- **Voluntary Donor Network (`/donor` & `/donor/dashboard`):** Rapid donor enrollment (`DNR-XXXXXX`), geolocation capture, 90-day recovery tracking, and self-service availability management.
- **Institution Onboarding (`/institution`):** 30-day free trial onboarding, automated proposal delivery, tiered monthly mobilisation plans, and Flutterwave subscription renewals.
- **Campus & State Ambassadors (`/ambassador`):** Nationwide campus and state community onboarding (`AMB-XXXXXX`) with instant WhatsApp community routing.
- **Request Tracking (`/track`) & Newsroom (`/reports`):** Real-time request status lookup by payment reference or phone number, plus public impact announcements.
- **Admin Operations Console (`/admin`):** Role-gated console for managing blood requests, ranked donor matching, donation appointment SLAs, blood bank verification tiers, institutions, ambassadors, newsroom posts, and webhook/email integrations.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 7, Tailwind CSS v4, Radix UI / shadcn, Leaflet
- **Backend & Auth:** Supabase (PostgreSQL, Row-Level Security, `SECURITY DEFINER` RPCs, Storage, Edge Functions on Deno)
- **Payments & Messaging:** Flutterwave v3 Checkout & Webhooks, Resend Transactional Email API, n8n Emergency Webhook Automation

---

## Local Development

### Prerequisites

- [Bun](https://bun.sh/) v1.1+ (or Node.js 20+)

### Setup

1. Install dependencies:
   ```sh
   bun install
   ```
2. Create a `.env` file in the project root:
   ```env
   VITE_SUPABASE_URL="https://<your-project-ref>.supabase.co"
   VITE_SUPABASE_PUBLISHABLE_KEY="<your-supabase-anon-key>"
   ```
3. Start the development server on `http://localhost:8080`:
   ```sh
   bun run dev
   ```
4. Type-check and build for production:
   ```sh
   bunx tsc --noEmit
   bun run build
   ```

---

## Supabase Edge Functions & Required Secrets

Deploy all Edge Functions to Supabase:

```sh
npx supabase login
npx supabase functions deploy --project-ref rudvrdqhcemewbhllefk
```

Configure the following secrets in **Supabase Dashboard → Edge Functions → Secrets**:

| Secret | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Direct Resend API key (`re_...`) for donation booking receipts and hospital onboarding proposals |
| `RESEND_FROM_EMAIL` | Verified sender address (defaults to `DonorMatch.ng <hello@donormatch.ng>`) |
| `PUBLIC_SITE_URL` | Canonical production URL (e.g. `https://www.donormatch.ng`) |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave live/test secret key for request & subscription checkouts |
| `FLUTTERWAVE_WEBHOOK_HASH` | Secret hash configured in Flutterwave Dashboard → Webhooks (`verif-hash` header) |
| `N8N_EMERGENCY_WEBHOOK_URL` | Fallback n8n webhook URL when not overridden in Admin → Settings |

---

## Contact

- **Official Email:** [hello@donormatch.ng](mailto:hello@donormatch.ng)
- **Operations Desk:** [team.donormatch@gmail.com](mailto:team.donormatch@gmail.com)
