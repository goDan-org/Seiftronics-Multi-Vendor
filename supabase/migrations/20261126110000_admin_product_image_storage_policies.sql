-- Allow authenticated goDan administrators to upload, replace and remove catalog images.
-- Public image reads remain governed by the existing public product-images bucket policy.
drop policy if exists "goDan admins upload product image files" on storage.objects;
create policy "goDan admins upload product image files"
on storage.objects for insert to authenticated
with check (bucket_id = 'product-images' and public.is_godan_admin());

drop policy if exists "goDan admins update product image files" on storage.objects;
create policy "goDan admins update product image files"
on storage.objects for update to authenticated
using (bucket_id = 'product-images' and public.is_godan_admin())
with check (bucket_id = 'product-images' and public.is_godan_admin());

drop policy if exists "goDan admins delete product image files" on storage.objects;
create policy "goDan admins delete product image files"
on storage.objects for delete to authenticated
using (bucket_id = 'product-images' and public.is_godan_admin());
