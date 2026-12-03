# Catalog Calculator — Admin panel

React + Vite admin dashboard for Catalog Calculator, reading the same Supabase project as the main app.

## Pages

| Page | Source | What you see |
| --- | --- | --- |
| Overview | all | Total / new / monthly active users, reports & extractions, charts per month, newest users, most valued artists |
| Users | `auth.users` + `profiles` (via `get_all_users_admin`) | Every account with role, sign-in method, joined, last sign-in, report and extraction counts. Filters, CSV export, per-user drawer, role change / ban |
| Reports | `user_reports` | Every saved valuation report, by platform, with the valuation figures |
| Extractions | `extraction_history` | Distributor catalog imports with revenue / streams / tracks |
| Leads | `cfa_leads` | Landing-page inquiries; change status, assignee and notes |
| Artist lookups | `api_cache` | Artists searched in the calculator and their cached stats |

## How login and data work

- **Login:** a simple check in the browser. `admin@cc.com` / `asdf1234` (prefilled by the "Fill admin login & sign in" button) opens the dashboard. To change it, edit `ADMIN_LOGIN` in `src/lib/auth.jsx`.
- **Data:** `api/admin.js` (a Vercel function, also served by `npm run dev`) reads Supabase with the service role key, so no Supabase key is in the browser.

## Setup

1. `npm install`
2. Add to `.env` (local) **and** Vercel → Settings → Environment Variables:
   - `VITE_SUPABASE_URL`: your project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase → Project Settings → API Keys → `service_role` / secret key. Never prefix it with `VITE_`.
3. Run `supabase/admin_setup.sql` in Supabase → SQL Editor, for exact monthly active users and to close the public `get_all_users_admin` leak.
4. `npm run dev` → http://localhost:5174. On Vercel, redeploy after changing environment variables.

## Monthly active users

With the SQL applied, a user counts as active in a month if the auth log shows a sign-in, token refresh or sign-up that month, or they saved a report or ran an extraction. Without it, the panel estimates from each user's *latest* sign-in only, and labels the chart as estimated.

## Deploy

Static build (`npm run build` → `dist/`). `vercel.json` includes the SPA rewrite. The page sends `noindex`.
# catalogcalculator-adminpanel
