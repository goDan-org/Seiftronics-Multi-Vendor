-- Admin access foundation. Roles are assigned only by trusted SQL/service-role workflows.
create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('super_admin', 'admin', 'product_manager', 'operations', 'finance', 'support')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

alter table public.admin_roles enable row level security;

create or replace function public.is_godan_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_roles
    where user_id = auth.uid()
      and role in ('super_admin', 'admin', 'product_manager', 'operations', 'finance', 'support')
  );
$$;

revoke all on function public.is_godan_admin() from public, anon;
grant execute on function public.is_godan_admin() to authenticated;

create policy "Admins can read own admin role"
on public.admin_roles for select
to authenticated
using (user_id = auth.uid());

-- Admin policies are additive; existing storefront policies remain in place.
create policy "goDan admins manage profiles"
on public.profiles for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());

create policy "goDan admins manage categories"
on public.categories for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());

create policy "goDan admins manage products"
on public.products for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());

create policy "goDan admins manage product images"
on public.product_images for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());

create policy "goDan admins manage reviews"
on public.product_reviews for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());

create policy "goDan admins manage carts"
on public.cart_items for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());

create policy "goDan admins manage orders"
on public.orders for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());

create policy "goDan admins manage order items"
on public.order_items for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());

create policy "goDan admins manage payments"
on public.payments for all to authenticated
using (public.is_godan_admin()) with check (public.is_godan_admin());
