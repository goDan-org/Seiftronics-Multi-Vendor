-- Admin-managed category content (short descriptions and display images).
alter table public.categories
  add column if not exists short_description text,
  add column if not exists image_url text;

insert into storage.buckets (id, name, public)
values ('category-images', 'category-images', true)
on conflict (id) do update set public = excluded.public;

create policy "Public read category images"
on storage.objects for select
using (bucket_id = 'category-images');

create policy "Admins upload category images"
on storage.objects for insert to authenticated
with check (bucket_id = 'category-images' and public.is_godan_admin());

create policy "Admins update category images"
on storage.objects for update to authenticated
using (bucket_id = 'category-images' and public.is_godan_admin())
with check (bucket_id = 'category-images' and public.is_godan_admin());

create policy "Admins delete category images"
on storage.objects for delete to authenticated
using (bucket_id = 'category-images' and public.is_godan_admin());
