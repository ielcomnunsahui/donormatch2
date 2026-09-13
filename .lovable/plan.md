# DonorMatch.ng — full review and rebuild on the new database

## What I found

The app code is all here (landing page, hospital request, donor sign-up, partner, institution onboarding, admin dashboard, plus newsroom, FAQ, contact, privacy and terms pages), and two background services for blood requests and institution onboarding.

The new DONORMATCH database, however, is **completely empty** — no tables, no file storage, no access rules. So right now every form and the admin dashboard fail. That is the main thing to fix.

Issues found in the review:

1. **Nothing exists in the new database.** Eight tables the app expects are missing: blood requests, donor registrations, partner inquiries, hospitals, institution accounts, payments, email log, news posts, plus integration settings.
2. **The oldest setup file is missing permission grants** for blood requests, donor registrations and partner inquiries. Even after creating those tables, every public form would fail with a permission error until the grants are added.
3. **The news photo storage area was never created** — only its access rules exist. Photo rules pointing at a missing storage area do nothing.
4. **Anyone who signs up becomes an admin.** There is no roles table. Every admin rule simply says "any signed-in user", so a stranger who registers an account could read all blood requests, donor phone numbers, payments and institution records. This needs a proper roles table and admin-only rules.
5. **Five finished pages are unreachable** — newsroom, FAQ, contact, privacy and terms are built but not wired into the site, so links to them hit "page not found".
6. **Payment provider keys are stored in a database table** (integration settings). Keys belong in the secure secret store, not in a table any admin row can read.
7. The newsroom reads published posts, but there is no admin screen to create a post or upload its photo, so it will always look empty.

## What I'll do

**Step 1 — Recreate the database, exactly.**
One migration that creates all nine tables with the exact same names, columns, defaults and checks the code already uses — no renaming, no guessing — plus the shared timestamp trigger, all indexes, the missing permission grants, and every access rule. Then the news photo storage area is created properly.

**Step 2 — Real admin roles.**
Add a separate roles table and a safe role-check function, and rewrite every admin rule to require the admin role instead of just being signed in. Public forms keep working for visitors; donor, payment and institution data becomes admin-only. I'll then grant you the admin role on the account you tell me to use.

**Step 3 — Connect the pages back up.**
Wire the newsroom, FAQ, contact, privacy and terms pages into the site so their links work, and refresh the generated database types so the code matches the new database.

**Step 4 — Add the missing newsroom admin screen** so you can publish an announcement with a photo, and the newsroom page actually shows something.

**Step 5 — Move payment keys into the secret store** and read them from the background services instead of the settings table.

**Step 6 — Walk the whole workflow end to end** in the live preview: submit a blood request as an individual and as a hospital, register a donor, submit a partner inquiry, run institution onboarding and its access code check, then confirm each one appears in the admin dashboard and that a non-admin account sees nothing. I'll report exactly what passed.

## Technical details

- Consolidated migration replaying `20260517215526`, `20260910113942`, `20260913001910` and `20260913001929` with the missing `GRANT SELECT, INSERT ... TO anon, authenticated` on `blood_requests`, `donor_registrations`, `partner_inquiries` and `GRANT ALL ... TO service_role` on all tables.
- `app_role` enum (`admin`, `staff`, `user`), `public.user_roles`, and `public.has_role(_user_id uuid, _role app_role)` as `SECURITY DEFINER STABLE SET search_path = public`; all `USING (true)` admin policies replaced with `has_role(auth.uid(), 'admin')`. Anonymous insert policies on the three public forms are preserved, including the `consent = true` check.
- `news-photos` bucket created via the bucket tool (private), storage policies re-pointed at admin role.
- Edge functions `blood-request` and `institution-onboarding` keep their names and payload contracts; they already use the service role key, so no signature changes.
- Routes added in `src/App.tsx` for `/reports`, `/faq`, `/contact`, `/privacy`, `/terms`; note the project currently runs as a Vite SPA with react-router rather than the platform's router — I'll leave that architecture untouched in this pass and flag it, since converting it is a separate, risky job.
- `src/integrations/supabase/types.ts` regenerates after the migration; no hand edits.

## One thing I need from you

Which email address should be the admin? I'll grant that account the admin role after the roles table exists. Without it, the admin dashboard will correctly show nothing to everyone.
