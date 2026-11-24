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


-- Storage uploads/deletes are available only to approved sellers in their own folder.
drop policy if exists "Sellers upload product image files" on storage.objects;
create policy "Approved sellers upload product image files" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'product-images'
  and auth.uid()::text = (storage.foldername(name))[1]
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_seller = true)
);

drop policy if exists "Sellers update product image files" on storage.objects;
create policy "Approved sellers update product image files" on storage.objects
for update to authenticated
using (
  bucket_id = 'product-images'
  and auth.uid()::text = (storage.foldername(name))[1]
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_seller = true)
)
with check (
  bucket_id = 'product-images'
  and auth.uid()::text = (storage.foldername(name))[1]
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_seller = true)
);

drop policy if exists "Sellers delete product image files" on storage.objects;
create policy "Approved sellers delete product image files" on storage.objects
for delete to authenticated
using (
  bucket_id = 'product-images'
  and auth.uid()::text = (storage.foldername(name))[1]
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_seller = true)
);
