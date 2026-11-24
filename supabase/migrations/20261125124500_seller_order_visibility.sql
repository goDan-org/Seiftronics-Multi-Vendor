-- Allow approved sellers to read only their own order line items.
-- Orders are visible to a seller only when the order contains their products.
create policy "Approved sellers view own order items"
on public.order_items
for select
using (
  auth.uid() = seller_id
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_seller = true
  )
);

create policy "Approved sellers view orders containing their items"
on public.orders
for select
using (
  exists (
    select 1 from public.order_items oi
    where oi.order_id = orders.id
      and oi.seller_id = auth.uid()
  )
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_seller = true
  )
);
