-- Align the role check with the role values allowed by the existing admin_roles table.
create or replace function public.is_godan_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $
  select exists (
    select 1 from public.admin_roles
    where user_id = auth.uid()
      and role in ('super_admin', 'operations_admin', 'product_manager', 'finance_admin', 'inventory_manager', 'support')
  );
$;
revoke all on function public.is_godan_admin() from public, anon;
grant execute on function public.is_godan_admin() to authenticated;

-- Append-only stock adjustment history and a guarded inventory adjustment function.
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  adjusted_by uuid not null references auth.users(id) on delete restrict,
  delta integer not null check (delta <> 0),
  stock_before integer not null check (stock_before >= 0),
  stock_after integer not null check (stock_after >= 0),
  reason text not null check (length(trim(reason)) between 3 and 500),
  created_at timestamptz not null default now()
);
create index if not exists inventory_movements_product_created_idx on public.inventory_movements(product_id, created_at desc);
alter table public.inventory_movements enable row level security;
create policy "goDan admins read stock movement history"
on public.inventory_movements for select to authenticated
using (public.is_godan_admin());

create or replace function public.admin_adjust_stock(p_product_id uuid, p_delta integer, p_reason text)
returns table(product_id uuid, stock_before integer, stock_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before integer;
  v_after integer;
begin
  if not public.is_godan_admin() then
    raise exception 'Admin access required';
  end if;
  if p_delta = 0 or p_delta is null then
    raise exception 'Stock adjustment cannot be zero';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 or length(trim(p_reason)) > 500 then
    raise exception 'Please provide a valid adjustment reason';
  end if;

  select stock into v_before from public.products where id = p_product_id for update;
  if not found then raise exception 'Product not found'; end if;
  v_after := v_before + p_delta;
  if v_after < 0 then raise exception 'Adjustment would result in negative stock'; end if;

  update public.products set stock = v_after, updated_at = now() where id = p_product_id;
  insert into public.inventory_movements(product_id, adjusted_by, delta, stock_before, stock_after, reason)
  values (p_product_id, auth.uid(), p_delta, v_before, v_after, trim(p_reason));
  return query select p_product_id, v_before, v_after;
end;
$$;
revoke all on function public.admin_adjust_stock(uuid, integer, text) from public, anon;
grant execute on function public.admin_adjust_stock(uuid, integer, text) to authenticated;
