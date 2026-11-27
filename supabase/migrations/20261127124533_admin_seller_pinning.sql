-- Admin seller pinning and SeifTronics official reseller visibility.
create table if not exists public.admin_pinned_sellers (
  seller_key text primary key,
  seller_id uuid references public.profiles(id) on delete cascade,
  pinned_by uuid references public.profiles(id) on delete set null,
  pinned_at timestamptz not null default now(),
  constraint admin_pinned_sellers_key_valid check (
    seller_key = 'official:seiftronics' or seller_key like 'seller:%'
  )
);
alter table public.admin_pinned_sellers enable row level security;
drop policy if exists admin_pinned_sellers_admin_read on public.admin_pinned_sellers;
create policy admin_pinned_sellers_admin_read on public.admin_pinned_sellers
for select to authenticated using (public.is_godan_admin());
drop policy if exists admin_pinned_sellers_admin_insert on public.admin_pinned_sellers;
create policy admin_pinned_sellers_admin_insert on public.admin_pinned_sellers
for insert to authenticated with check (public.is_godan_admin() and pinned_by = auth.uid());
drop policy if exists admin_pinned_sellers_admin_delete on public.admin_pinned_sellers;
create policy admin_pinned_sellers_admin_delete on public.admin_pinned_sellers
for delete to authenticated using (public.is_godan_admin());
grant select, insert, delete on public.admin_pinned_sellers to authenticated;
