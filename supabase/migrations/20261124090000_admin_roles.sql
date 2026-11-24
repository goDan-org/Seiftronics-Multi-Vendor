-- Admin authorization foundation. Roles are assigned explicitly by a trusted operator.
create table if not exists public.admin_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null check (role in ('super_admin','operations_admin','product_manager','finance_admin','inventory_manager','support')),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);
alter table public.admin_roles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_roles
    where user_id = auth.uid()
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create policy "Admins can read admin roles"
on public.admin_roles for select to authenticated
using (public.is_admin());

-- Do not create policies allowing users to self-assign or modify roles.
