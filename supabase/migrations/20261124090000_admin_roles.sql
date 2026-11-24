-- Compatibility helper for the admin dashboard.
-- The marketplace admin foundation defines public.is_godan_admin(); use it as the single source of truth.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_godan_admin();
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
