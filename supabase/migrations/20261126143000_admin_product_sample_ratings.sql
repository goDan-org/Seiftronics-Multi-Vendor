-- Admin-managed sample ratings for directly uploaded catalog products.
-- These are explicitly flagged as sample ratings, not verified customer reviews.
alter table public.products
  add column if not exists admin_rating numeric(2,1),
  add column if not exists admin_rating_count integer,
  add column if not exists admin_rating_is_sample boolean not null default false;

alter table public.products
  drop constraint if exists products_admin_rating_range_check,
  drop constraint if exists products_admin_rating_count_nonnegative_check;

alter table public.products
  add constraint products_admin_rating_range_check
    check (admin_rating is null or (admin_rating >= 0 and admin_rating <= 5)),
  add constraint products_admin_rating_count_nonnegative_check
    check (admin_rating_count is null or admin_rating_count >= 0);
