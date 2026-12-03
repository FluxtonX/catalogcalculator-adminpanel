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

## Setup

1. `npm install`
2. `.env` needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `.env.example`). Only the anon key is used; never put the service-role key in this app.
3. **Run `supabase/admin_setup.sql`** in Supabase Dashboard → SQL Editor. Without it the panel shows users only, and reports, extractions and exact monthly active users stay hidden.
4. Create the shared admin login: Supabase Dashboard → Authentication → Users → **Add user → Create new user**, email `admin@catalogcalculator.com`, the shared password, tick **Auto Confirm User**. No role setup needed: `admin_setup.sql` trusts this email. To use a different email, change it in `admin_setup.sql` (and `.env`) and re-run the SQL.
   - Optional: put the same email/password in `.env` as `VITE_DEV_ADMIN_EMAIL` / `VITE_DEV_ADMIN_PASSWORD` to get a one-click "Fill admin login & sign in" button. It only appears in `npm run dev`; production builds never include the password.
5. `npm run dev` → http://localhost:5174

Sign-in is one shared email + password. Anyone with the link and the password can use the panel. The database only returns admin data to that login (or to users with `profiles.role = 'admin'`), so the main app's customers can't read it even though they also have Supabase accounts.

## Monthly active users

With the SQL applied, a user counts as active in a month if the auth log shows a sign-in, token refresh or sign-up that month, or they saved a report or ran an extraction. Without it, the panel estimates from each user's *latest* sign-in only, and labels the chart as estimated.

## Deploy

Static build (`npm run build` → `dist/`). `vercel.json` includes the SPA rewrite. The page sends `noindex`.
# catalogcalculator-adminpanel
