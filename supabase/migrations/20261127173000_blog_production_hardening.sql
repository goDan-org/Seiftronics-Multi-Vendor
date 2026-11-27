-- Production hardening for the SeifTronics editorial table.
-- Existing blog posts remain compatible; constraints are validated immediately.
alter table public.blog_posts
  add constraint blog_posts_title_nonempty check (length(trim(title)) >= 5),
  add constraint blog_posts_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add constraint blog_posts_excerpt_length check (excerpt is null or length(excerpt) <= 300),
  add constraint blog_posts_content_nonempty check (length(trim(content)) >= 40),
  add constraint blog_posts_author_length check (length(trim(author_name)) between 1 and 80);

create index if not exists blog_posts_published_feed_idx
  on public.blog_posts (published_at desc)
  where status = 'published';

create index if not exists blog_posts_category_feed_idx
  on public.blog_posts (category, published_at desc)
  where status = 'published';

create or replace function public.blog_posts_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists blog_posts_touch_updated_at on public.blog_posts;
create trigger blog_posts_touch_updated_at
before update on public.blog_posts
for each row execute function public.blog_posts_touch_updated_at();

-- Keep public reads scoped to published content; admin policy is separate.
drop policy if exists "Published blog posts are public" on public.blog_posts;
create policy "Published blog posts are public"
  on public.blog_posts for select to anon, authenticated
  using (status = 'published');

drop policy if exists "Admins manage blog posts" on public.blog_posts;
create policy "Admins manage blog posts"
  on public.blog_posts for all to authenticated
  using (public.is_godan_admin())
  with check (public.is_godan_admin());
