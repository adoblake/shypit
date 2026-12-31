# Shypit

Freight workspace for businesses and the carriers who move their loads: post loads, compare quotes, book, track packages and record delivery. React + Vite on Supabase. Private pilot; rates are illustrative and banking runs in test mode only.

## Try it

- **Public demo, no account:** https://adoblake.github.io/shypit/ → **I ship freight** or **I haul freight**. Direct links: `?demo=business`, `?demo=carrier`, `?demo=business&view=tracking`. The demo runs entirely in the visitor's browser tab with sample data: nothing is saved to the server, shared with other visitors, booked or charged. Switching sides in the demo shows both ends of a load-board booking.
- **Members:** sign in with email and password. Accounts are invitation-only for now; an administrator assigns each person a business or carrier workspace. Open self sign-up (with administrator approval before using the shared load board) is planned once an email service is connected.
- **Admins:** the admin side is restricted to the founders' administrator accounts.

[Partner test drive](docs/partner-test.md) · [Admin and team walkthrough](https://adoblake.github.io/shypit/walkthrough/) (captioned recording with fictional accounts)

## What's in it

- **Business:** create shipments with a distance-based illustrative estimate, book, reschedule, repeat recent routes, post to the load board, confirm one carrier, track packages (number, scanner or bulk import) and download company reports.
- **Carrier:** search the load board, send quotes or accept fixed rates, see confirmed jobs with addresses released only after booking, confirm pickup, record a proof filename and complete delivery.
- **Admin:** members, roles, workspace access and test-mode finance.

## Run

Node 24 and npm 11:

```sh
npm ci
cp .env.example .env.local   # public settings only; never privileged keys
npm run dev -- --host 0.0.0.0
```

Without settings the sign-in screen shows as unavailable; the demo still works.

## Verify (same as CI)

```sh
npm run test:policies
npm run test:auth-server
npm run build
npm test
npm run test:production
```

Browser tests run at desktop and mobile sizes and intercept the identity API in the test runner; there is no sign-in bypass in shipped code. Policy and migration tests run the real PostgreSQL policies and triggers in PGlite. Locally, tests use `/usr/bin/chromium`; `CI=1` uses Playwright's own browser.

## Backend and deployment

- [Supabase setup](supabase/SETUP.md): schema, migrations, auth gateway (`shypit-auth`) and banking (`shypit-banking`) edge functions. Apply a database change **before** merging code that depends on it.
- [Founder access](docs/preview-access.md) · [Account recovery](docs/account-recovery.md) · [Load board](docs/marketplace.md) · [Admin workspace](docs/admin-workspace.md) · [Banking (test mode)](docs/banking.md) · [Tracking integrations](docs/tms.md)
- Pushes to `feat/shypit-foundation` build, check and publish the site to GitHub Pages at `/shypit/`. Pages must use **GitHub Actions** as its source.

## Limits of the pilot

No real dispatch, GPS tracking, carrier authority checks, label purchase, customer notifications, billing or payouts. Proof of delivery saves a filename only. Sessions end after 15 minutes idle and on page refresh. Frontend role visibility is not a security boundary: database policies enforce access.
