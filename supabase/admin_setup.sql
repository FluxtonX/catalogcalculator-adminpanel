-- =====================================================================
-- Catalog Calculator — Admin Panel setup
-- Run once in Supabase Dashboard → SQL Editor. Safe to re-run.
--
-- What it does
--   1. is_admin()                     true for the panel's server (service
--                                     role) and for role = 'admin' users
--   2. get_all_users_admin()          now REQUIRES an admin session
--                                     (it was callable by anyone with the
--                                     public anon key and leaked every
--                                     user's email + last sign-in)
--   3. admin_monthly_active_users()   real monthly active users from the
--                                     auth audit log + app activity
--   4. RLS policies so admins can read every profile, report, extraction
--      and invitation, and change user roles
--
-- Nothing here weakens access for normal users: every new policy is
-- gated on is_admin().
-- =====================================================================


-- 1. is_admin() ---------------------------------------------------------
-- Who may read admin data:
--   • the admin panel's server function (it connects with the
--     service-role key, which never reaches a browser)
--   • users with profiles.role = 'admin' (keeps the main app's own
--     /admin page working)
-- Every Catalog Calculator customer is also a logged-in Supabase user,
-- so this must never become "any authenticated user".
-- SECURITY DEFINER so it can read profiles without tripping the RLS
-- policies below (avoids infinite policy recursion).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(auth.jwt() ->> 'role', '') = 'service_role'
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role::text = 'admin'
    );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;


-- 2. get_all_users_admin() — locked down --------------------------------
-- Same columns the main app's AdminPanel already uses, plus provider and
-- email_confirmed_at. Returns every auth user, even ones without a
-- profile row.
drop function if exists public.get_all_users_admin();

create function public.get_all_users_admin()
returns table (
  id uuid,
  email text,
  full_name text,
  avatar_url text,
  role text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  provider text,
  email_confirmed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return query
    select
      u.id,
      u.email::text,
      p.full_name::text,
      p.avatar_url::text,
      p.role::text,
      u.created_at,
      u.last_sign_in_at,
      (u.raw_app_meta_data ->> 'provider')::text,
      u.email_confirmed_at
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at desc;
end;
$$;

revoke all on function public.get_all_users_admin() from public, anon;
grant execute on function public.get_all_users_admin() to authenticated, service_role;


-- 3. admin_monthly_active_users() ---------------------------------------
-- A user counts as active in a month if they signed in, refreshed a
-- session, signed up, saved a report or ran an extraction that month.
create or replace function public.admin_monthly_active_users(months int default 24)
returns table (month date, active_users bigint)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return query
    with ev as (
      select a.created_at as ts, a.payload ->> 'actor_id' as uid
      from auth.audit_log_entries a
      where a.payload ->> 'action' in ('login', 'token_refreshed', 'user_signedup')
      union all
      select r.created_at, r.user_id::text from public.user_reports r
      union all
      select e.created_at, e.user_id::text from public.extraction_history e
    )
    select date_trunc('month', ev.ts)::date as month,
           count(distinct ev.uid)           as active_users
    from ev
    where ev.uid is not null
      and ev.ts >= date_trunc('month', now()) - make_interval(months => greatest(months, 1) - 1)
    group by 1
    order by 1;
end;
$$;

revoke all on function public.admin_monthly_active_users(int) from public, anon;
grant execute on function public.admin_monthly_active_users(int) to authenticated, service_role;


-- 4. Admin RLS policies -------------------------------------------------
drop policy if exists "Admins can read all profiles" on public.profiles;
create policy "Admins can read all profiles"
  on public.profiles for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update profiles" on public.profiles;
create policy "Admins can update profiles"
  on public.profiles for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can read all reports" on public.user_reports;
create policy "Admins can read all reports"
  on public.user_reports for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins can read all extractions" on public.extraction_history;
create policy "Admins can read all extractions"
  on public.extraction_history for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins can read all invitations" on public.invitations;
create policy "Admins can read all invitations"
  on public.invitations for select to authenticated
  using (public.is_admin());


-- =====================================================================
-- OPTIONAL — NOT RUN BY DEFAULT. Read before uncommenting.
--
-- cfa_leads currently lets ANYONE with the public anon key read, edit
-- and delete every lead (emails, messages, notes). The landing page in
-- the main app relies on that today: leadService.js looks up an existing
-- lead by email and updates it to merge repeat inquiries.
--
-- Uncommenting this block makes leads admin-only for read/update/delete
-- while still letting the public submit new leads. Before you do, move
-- the "find existing lead by email and merge" logic in leadService.js
-- into a SECURITY DEFINER function or an Edge Function, or repeat
-- inquiries will create duplicate leads instead of merging.
-- =====================================================================
-- drop policy if exists "Allow read on cfa_leads"   on public.cfa_leads;
-- drop policy if exists "Allow update on cfa_leads" on public.cfa_leads;
-- drop policy if exists "Allow delete on cfa_leads" on public.cfa_leads;
-- create policy "Admins can read leads"   on public.cfa_leads for select to authenticated using (public.is_admin());
-- create policy "Admins can update leads" on public.cfa_leads for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- create policy "Admins can delete leads" on public.cfa_leads for delete to authenticated using (public.is_admin());
