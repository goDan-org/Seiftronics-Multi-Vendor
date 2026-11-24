-- Centralized admin capability checks. This is additive and does not change existing RLS policies.
-- New policies should call public.has_admin_permission() rather than granting broad is_admin access.

create or replace function public.has_admin_permission(permission_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_roles ar
    where ar.user_id = auth.uid()
      and (
        ar.role in ('super_admin', 'admin')
        or (permission_key in ('catalog.read', 'catalog.write') and ar.role = 'product_manager')
        or (permission_key in ('inventory.read', 'inventory.write') and ar.role = 'inventory_manager')
        or (permission_key in ('orders.read', 'orders.write', 'sellers.read', 'sellers.write', 'customers.read') and ar.role in ('operations_admin', 'operations'))
        or (permission_key in ('finance.read', 'finance.write', 'payments.read', 'payments.write', 'refunds.read', 'refunds.write') and ar.role in ('finance_admin', 'finance'))
        or (permission_key in ('orders.read', 'customers.read', 'sellers.read', 'catalog.read', 'inventory.read', 'payments.read') and ar.role in ('support'))
      )
  );
$$;

revoke all on function public.has_admin_permission(text) from public, anon;
grant execute on function public.has_admin_permission(text) to authenticated;

-- A read-only convenience check for the admin UI and server-side route guards.
create or replace function public.get_my_admin_permissions()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(permission_key order by permission_key), array[]::text[])
  from (
    select distinct permission_key
    from unnest(array[
      'catalog.read', 'catalog.write',
      'inventory.read', 'inventory.write',
      'orders.read', 'orders.write',
      'sellers.read', 'sellers.write',
      'customers.read',
      'finance.read', 'finance.write',
      'payments.read', 'payments.write',
      'refunds.read', 'refunds.write'
    ]::text[]) permission_key
    where public.has_admin_permission(permission_key)
  ) granted;
$$;

revoke all on function public.get_my_admin_permissions() from public, anon;
grant execute on function public.get_my_admin_permissions() to authenticated;
