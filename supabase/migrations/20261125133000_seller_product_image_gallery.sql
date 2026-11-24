-- Product image gallery: constrain the public product-images bucket to supported image formats.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'product-images';

-- Ensure image metadata writes are limited to approved sellers and their own products.
drop policy if exists "Sellers manage own product images" on public.product_images;
create policy "Approved sellers manage own product images"
on public.product_images
for all
to authenticated
using (
  exists (
    select 1 from public.products p
    join public.profiles seller on seller.id = p.seller_id and seller.is_seller = true
    where p.id = product_id and p.seller_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.products p
    join public.profiles seller on seller.id = p.seller_id and seller.is_seller = true
    where p.id = product_id and p.seller_id = auth.uid()
  )
);
