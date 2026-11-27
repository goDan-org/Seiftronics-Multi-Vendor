-- Seller Academy completion and quiz progress. Curriculum content is versioned in the frontend.
create table if not exists public.seller_academy_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null check (length(lesson_id) between 1 and 80),
  completed boolean not null default false,
  quiz_score integer check (quiz_score is null or quiz_score between 0 and 100),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index if not exists seller_academy_progress_user_idx on public.seller_academy_progress(user_id);
alter table public.seller_academy_progress enable row level security;
drop policy if exists seller_academy_progress_select_self on public.seller_academy_progress;
create policy seller_academy_progress_select_self on public.seller_academy_progress for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists seller_academy_progress_insert_self on public.seller_academy_progress;
create policy seller_academy_progress_insert_self on public.seller_academy_progress for insert to authenticated with check (user_id = auth.uid());
drop policy if exists seller_academy_progress_update_self on public.seller_academy_progress;
create policy seller_academy_progress_update_self on public.seller_academy_progress for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.seller_academy_progress to authenticated;
create or replace function public.seller_academy_progress_touch_updated_at() returns trigger language plpgsql set search_path=public as $$ begin new.updated_at=now(); return new; end; $$;
drop trigger if exists seller_academy_progress_updated_at on public.seller_academy_progress;
create trigger seller_academy_progress_updated_at before update on public.seller_academy_progress for each row execute function public.seller_academy_progress_touch_updated_at();
