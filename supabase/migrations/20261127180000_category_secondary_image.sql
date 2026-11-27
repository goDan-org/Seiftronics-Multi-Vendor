-- Add a second optional category image for category galleries.
alter table public.categories
  add column if not exists secondary_image_url text;
