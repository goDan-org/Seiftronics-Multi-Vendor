create table if not exists public.blog_posts (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 slug text not null unique,
 excerpt text,
 content text not null default '',
 category text not null default 'Buying Guides',
 cover_image_url text,
 author_name text not null default 'SeifTronics',
 status text not null default 'draft' check(status in ('draft','published')),
 published_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.blog_posts enable row level security;
drop policy if exists "Published blog posts are public" on public.blog_posts;
create policy "Published blog posts are public" on public.blog_posts for select using (status='published');
drop policy if exists "Admins manage blog posts" on public.blog_posts;
create policy "Admins manage blog posts" on public.blog_posts for all to authenticated using (public.is_godan_admin()) with check (public.is_godan_admin());
grant select on public.blog_posts to anon, authenticated;
grant insert, update, delete on public.blog_posts to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('blog-images','blog-images',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "Public blog image read" on storage.objects;
create policy "Public blog image read" on storage.objects for select using (bucket_id='blog-images');
drop policy if exists "Admins upload blog images" on storage.objects;
create policy "Admins upload blog images" on storage.objects for insert to authenticated with check (bucket_id='blog-images' and public.is_godan_admin());
drop policy if exists "Admins update blog images" on storage.objects;
create policy "Admins update blog images" on storage.objects for update to authenticated using (bucket_id='blog-images' and public.is_godan_admin()) with check (bucket_id='blog-images' and public.is_godan_admin());
drop policy if exists "Admins delete blog images" on storage.objects;
create policy "Admins delete blog images" on storage.objects for delete to authenticated using (bucket_id='blog-images' and public.is_godan_admin());
