# DonorMatch — landing page (stage 1)

## What I found first

Your DONORMATCH database is already connected to this project. Two things worth knowing before we build:

- The project itself is still the blank starter screen — there are no pages yet.
- The database is empty: no tables, no access rules, no file storage, no user roles.

So there is nothing existing to review or copy exactly. Anything we want (schema, roles, storage) gets created fresh here, and I'll keep every name consistent between the database and the page code.

## What I'll build now

A single public landing page at the home address, presenting DonorMatch as a platform that connects donors with the people and organisations that need them.

Sections:

1. Hero — name, one-line promise, primary "Join the waitlist" action
2. How it works — three steps: create a profile, get matched, connect safely
3. Who it's for — donors / recipients / organisations
4. Trust — privacy, verification, consent-first messaging
5. Waitlist form — name, email, and whether they're a donor, recipient or organisation
6. Footer

The waitlist form saves real entries into your DONORMATCH database, so signups are captured from day one.

Design: I'll use a calm, credible medical-humanitarian direction — deep teal and warm coral accents, generous spacing, one strong hero image. Nothing purple, no generic template look. If you'd rather see a few alternatives first, say so and I'll show options instead.

## Not in this stage

Accounts, login, donor/recipient profiles, the matching engine, admin tools, file uploads and user roles are all bigger pieces. I'd rather get the public page and waitlist right, then plan those as stage 2 once you confirm how matching should actually work.

## Technical details

- New database table `waitlist_signups`: `full_name`, `email` (unique), `role` (donor / recipient / organisation), `message`, timestamps.
- Access rules: row level security on; anonymous visitors may insert only; no public read, so signups can't be scraped. Explicit grants for `anon`, `authenticated` and `service_role` in the same migration.
- Insert goes through a TanStack `createServerFn` using the publishable key, with Zod validation on name, email and role.
- Page rewritten at `src/routes/index.tsx` (replacing the placeholder), with its own `head()` — unique title, description, og/twitter tags, single H1, semantic sections, JSON-LD `Organization`.
- Design tokens (colours, gradients, shadows, fonts) defined in `src/styles.css`; no hardcoded colour classes in components. Fonts loaded via `<link>` in `__root.tsx`.
- Hero image generated as a project asset.

## Open question

Tell me in one line what DonorMatch actually matches (blood, organs, charitable giving, something else) and I'll make the copy accurate rather than generic. Otherwise I'll write it as a general donor-to-cause matching platform and you can correct the wording after.
