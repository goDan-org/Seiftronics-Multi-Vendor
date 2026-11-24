-- Restrict seller product writes to accounts that have been approved.
drop policy if exists "Sellers manage own products" on public.products;
create policy "Approved sellers manage own products"
on public.products
for all
to authenticated
using (
  auth.uid() = seller_id
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_seller = true)
)
with check (
  auth.uid() = seller_id
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_seller = true)
);
